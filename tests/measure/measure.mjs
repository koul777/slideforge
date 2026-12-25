// 지표 측정. 쓰는 법: node tests/measure/measure.mjs --part export,gen,files,security,ui,speed --split dev --root . --port 4280 --out .tmp/measure.json
// 빌드한 앱(npm run build)이 있어야 한다. 외부 연결과 진짜 모델 CLI는 쓰지 않는다.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

import { post, startApp, upload } from "./lib/server.mjs";
import { layoutProblems, readPptx } from "./lib/pptx-check.mjs";
import { pdfProblems, readPdf } from "./lib/pdf-check.mjs";

const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((a) => a.trim().split(/\s+/)));
const root = path.resolve(args.root ?? ".");
const port = Number(args.port ?? 4280);
const parts = (args.part ?? "export,gen,files,security").split(",");
const split = args.split ?? "dev";
const { decks, generation, broken } = await import(`./cases.${split}.mjs`);
const { files, security } = await import(`./cases-files.${split}.mjs`);

const norm = (v) => String(v ?? "").replace(/\s+/g, "");
const ratio = (ok, total) => ({ ok, total, pct: total ? Math.round((ok / total) * 1000) / 10 : null });
const korean = (v) => typeof v === "string" && /[가-힣]/.test(v);
const deckBody = (deck) => ({ slides: deck.slides, theme: deck.theme, font: deck.font, title: deck.name, slideSize: args.size ?? "wide", includeNotes: true, embedFonts: true, deckRenderMode: "editable" });

/** 화면에서 비교 장의 두 칸 제목이 어떻게 보이는지. 부제에서 못 나누면 화면은 현재/목표로 적는다. */
export function headings(slide) {
  const parts = (slide.subtitle ?? "").split(/\s(?:vs\.?|VS\.?|대|\/|\|)\s/).map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? parts.slice(0, 2) : ["현재", "목표"];
}

/** 모델이 요점을 배열이 아니라 여러 줄짜리 글 하나로 줄 때가 있다. */
const bulletList = (bullets) => (typeof bullets === "string" ? bullets.split("\n").map((line) => line.trim()).filter(Boolean) : bullets);

/** 한 장에서 청중이 봐야 하는 글자 목록 */
export function slideItems(slide) {
  const items = [slide.title];
  if (slide.subtitle && slide.type !== "comparison") items.push(slide.subtitle);
  if (slide.type === "comparison") items.push(...headings(slide));
  if (["content", "comparison", "summary", "image_content"].includes(slide.type)) items.push(...slide.bullets);
  if (slide.type === "kpi") for (const c of slide.kpiCards) items.push(c.value, c.label, ...(c.description ? [c.description] : []));
  if (slide.type === "chart") slide.chart.labels.forEach((label, i) => items.push(label, String(slide.chart.values[i])));
  return items;
}

const plain = (v) => norm(v).replace(/(?<=\d),(?=\d{3})/g, "");
function missing(slide, haystack) {
  const text = plain(haystack);
  // "머리말: 설명"은 두 칸으로 나누어 보여 주므로 두 조각이 모두 있으면 남은 것으로 본다.
  const has = (item) => text.includes(plain(item)) || (/[:：]/.test(item) && item.split(/[:：]\s*/).every((piece) => text.includes(plain(piece))));
  return slideItems(slide).filter((item) => !has(item));
}

function pngSize(buffer) {
  return { w: buffer.readUInt32BE(16), h: buffer.readUInt32BE(20) };
}

async function partExport(app) {
  const out = { pptx: { slides: 0, overflow: [], small: [], missing: [], images: [], colors: [], fonts: [] }, pdf: { slides: 0, overflow: [], missing: [], images: [], failed: [] } };
  let items = 0;
  let pptxMiss = 0;
  let pdfMiss = 0;
  let pictures = 0;
  for (const deck of decks) {
    const result = await post(app.base, "/api/export-pptx", deckBody(deck));
    if (result.status !== 200) throw new Error(`PPTX 실패 ${deck.id}: ${result.json?.error}`);
    const { slides } = await readPptx(result.buffer);
    deck.slides.forEach((slide, i) => {
      const at = `${deck.id}-${i + 1}`;
      const got = slides[i];
      out.pptx.slides += 1;
      for (const font of ["malgun", "pretendard"]) {
        const { problems, small } = layoutProblems(got, font);
        if (problems.length && !out.pptx.overflow.some((o) => o.at === at)) out.pptx.overflow.push({ at, font, count: problems.length, first: problems[0] });
        if (small.length && !out.pptx.small.some((o) => o.at === at)) out.pptx.small.push({ at, first: small[0] });
      }
      const chart = got.charts[0];
      const text = got.shapes.map((s) => s.text).join("\n") + (chart ? `\n${chart.labels.join("\n")}\n${chart.showsValues ? chart.values.join("\n") : ""}` : "");
      const lost = missing(slide, text);
      items += slideItems(slide).length;
      pptxMiss += lost.length;
      if (lost.length) out.pptx.missing.push({ at, lost });
      const fonts = got.shapes.flatMap((s) => s.fonts).filter((f) => f.includes(","));
      if (fonts.length) out.pptx.fonts.push({ at, font: fonts[0] });
      if (chart && chart.colors.some((c) => ["F7F8FB", "E9EEF7", "10284A", "071529", "3157D8", "6746D6", "0B1020", "17213B", "FFFFFF", "F3F7F2", "DFEFE5", "FFF8F3", "FFE4DA"].includes(c))) out.pptx.colors.push({ at, colors: chart.colors });
      if (slide.imageData && ["title", "image_content"].includes(slide.type)) {
        pictures += 1;
        const image = got.images[0];
        if (!image?.bytes) out.pptx.images.push({ at, why: "그림 없음" });
        else {
          const native = pngSize(image.bytes);
          const crop = Object.fromEntries([...image.crop.matchAll(/([lrtb])="(-?\d+)"/g)].map((m) => [m[1], m[2] / 100000]));
          const shown = (native.w * (1 - (crop.l ?? 0) - (crop.r ?? 0))) / (native.h * (1 - (crop.t ?? 0) - (crop.b ?? 0)));
          const box = image.w / image.h;
          if (Math.abs(shown / box - 1) > 0.02) out.pptx.images.push({ at, why: `비율이 ${(box / shown).toFixed(2)}배로 늘어남` });
        }
      }
    });

    const pdf = await post(app.base, "/api/export-pdf", deckBody(deck));
    if (pdf.status !== 200) {
      out.pdf.failed.push({ deck: deck.id, error: pdf.json?.error });
      out.pdf.slides += deck.slides.length;
      deck.slides.forEach((slide, i) => { pdfMiss += slideItems(slide).length; out.pdf.overflow.push({ at: `${deck.id}-${i + 1}`, first: "내보내기 실패" }); });
      continue;
    }
    const pages = await readPdf(pdf.buffer);
    deck.slides.forEach((slide, i) => {
      const at = `${deck.id}-${i + 1}`;
      out.pdf.slides += 1;
      const page = pages[i];
      const problems = pdfProblems(page);
      if (problems.length) out.pdf.overflow.push({ at, count: problems.length, first: problems[0] });
      const lost = missing(slide, page.items.map((t) => t.text).join("\n"));
      pdfMiss += lost.length;
      if (lost.length) out.pdf.missing.push({ at, lost });
      if (slide.imageData && ["title", "image_content"].includes(slide.type) && page.images === 0) out.pdf.images.push({ at, why: "그림 없음" });
    });
    if (args.keep) { fs.mkdirSync(args.keep, { recursive: true }); fs.writeFileSync(path.join(args.keep, `${deck.id}.pptx`), result.buffer); fs.writeFileSync(path.join(args.keep, `${deck.id}.pdf`), pdf.buffer); }
  }
  return {
    summary: {
      "PPTX 넘치는 장": ratio(out.pptx.overflow.length, out.pptx.slides), "PPTX 9pt보다 작은 글자 장": ratio(out.pptx.small.length, out.pptx.slides),
      "PDF 넘치는 장": ratio(out.pdf.overflow.length, out.pdf.slides),
      "PPTX 글자 보존": ratio(items - pptxMiss, items), "PDF 글자 보존": ratio(items - pdfMiss, items),
      "PPTX 그림 온전함": ratio(pictures - out.pptx.images.length, pictures), "PDF 그림 있음": ratio(pictures - out.pdf.images.length, pictures),
      "PPTX 배경에 묻히는 차트 색": out.pptx.colors.length, "PPTX 잘못된 글꼴 이름 장": out.pptx.fonts.length,
    },
    detail: out,
  };
}

const genBody = (c) => ({ aiProvider: "codex", inputMode: "direct-text", title: c.title, purpose: "직원 설명회", tone: "business", slideCount: c.slideCount, content: c.content, theme: "clean-white", font: "Pretendard", deckFormat: "presenter", visualStyle: "professional", generationMode: "quick", deckRenderMode: "editable", stylePrompt: "" });
const fill = (s, i) => ({ slideNumber: i + 1, subtitle: "", bullets: [], notes: "근거: 원문", sourceRefs: ["원문"], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [], ...s });

async function partGen(app) {
  const misses = [];
  let total = 0;
  let kept = 0;
  const decksOut = {};
  for (const c of generation) {
    app.answer({ raw: JSON.stringify({ designSystem: "", slides: c.slides.map(fill) }) });
    const { status, json } = await post(app.base, "/api/generate-slides", genBody(c));
    const slides = status === 200 ? json.slides : [];
    decksOut[c.id] = slides;
    const seen = slides.map((s) => JSON.stringify([s.title, s.subtitle, s.bullets, s.kpiCards ?? [], s.chart ?? {}]));
    const wanted = c.slides.flatMap((s) => [s.title, s.subtitle, ...bulletList(s.bullets), ...(s.kpiCards ?? []).flatMap((k) => [String(k.value), k.label])].filter(Boolean).map((text) => ({ text, exact: true })));
    for (const item of wanted) {
      total += 1;
      const found = slides.some((s) => [s.title, s.subtitle, ...s.bullets, ...(s.kpiCards ?? []).flatMap((k) => [k.value, k.label])].includes(item.text));
      if (found) kept += 1; else misses.push(`${c.id}: ${item.text}`);
    }
    for (const s of c.slides.filter((x) => x.chartLabels?.length)) {
      s.chartLabels.forEach((label, i) => {
        const value = typeof s.chartValues[i] === "string" ? Number(s.chartValues[i].replace(/,/g, "")) : s.chartValues[i];
        if (typeof value !== "number") return;
        total += 1;
        const ok = slides.some((x) => x.chart?.labels.some((l, k) => l === label && x.chart.values[k] === value));
        if (ok) kept += 1; else misses.push(`${c.id}: 차트 ${label}=${value}`);
      });
      const wrong = slides.flatMap((x) => (x.chart?.labels ?? []).map((l, k) => [l, x.chart.values[k]])).filter(([l, v]) => s.chartLabels.includes(l) && Number(String(s.chartValues[s.chartLabels.indexOf(l)] ?? NaN).replace(/,/g, "")) !== v);
      for (const [l, v] of wrong) misses.push(`${c.id}: 차트에 틀린 값 ${l}=${v}`);
    }
    void seen;
  }

  const brokenOut = [];
  for (const b of broken) {
    app.answer({ raw: b.raw, exit: b.exit, stderr: b.stderr });
    const base = genBody({ title: "회의실 예약 규칙", slideCount: 4, content: "예약 312건 가운데 104건이 비어 있었다. 10분 안에 오지 않으면 예약을 푼다." });
    const { status, json } = await post(app.base, b.endpoint === "outline" ? "/api/generate-outline" : "/api/generate-slides", base);
    let ok;
    let why = "";
    if (b.expect === "message") {
      ok = status >= 400 && korean(json?.error) && !/알 수 없는 오류/.test(json.error);
      why = status === 200 ? "받은 내용이 없는데 성공으로 처리함" : json?.error ?? "";
    } else if (status !== 200) {
      ok = false;
      why = `${status} ${json?.error ?? ""}`;
    } else {
      const list = json.slides ?? json.outline;
      const text = norm(JSON.stringify(list));
      const lost = b.keep.filter((k) => !text.includes(norm(k)));
      const blank = (json.slides ?? []).filter((s) => !["title", "section"].includes(s.type) && s.bullets.length === 0 && !s.chart && !(s.kpiCards?.length));
      const short = Boolean(b.partial);
      const told = !short || korean(json.notice);
      ok = lost.length === 0 && blank.length === 0 && told;
      why = [lost.length ? `빠짐 ${lost.length}개` : "", blank.length ? "빈 장" : "", told ? "" : "채워 넣은 장을 알리지 않음"].filter(Boolean).join(", ");
    }
    brokenOut.push({ id: b.id, name: b.name, ok, why });
  }
  return { summary: { "원문 내용 보존(생성)": ratio(kept, total), "깨진 응답 이어 가기": ratio(brokenOut.filter((b) => b.ok).length, brokenOut.length) }, detail: { misses, broken: brokenOut }, decksOut };
}

async function partFiles(app) {
  let total = 0;
  let ok = 0;
  const fails = [];
  const check = (id, name, pass) => { total += 1; if (pass) ok += 1; else fails.push(`${id}: ${name}`); };
  for (const f of files) {
    const { json } = await upload(app.base, "/api/extract-file", await f.build(), f.fileName);
    const text = json?.text ?? "";
    const lines = text.split("\n");
    for (const m of f.must) check(f.id, `글자 그대로: ${m}`, text.includes(m));
    for (const row of f.rows ?? []) check(f.id, `같은 줄: ${row.join(", ")}`, lines.some((l) => row.every((v) => l.includes(v))));
    if (f.gap) { const line = lines.find((l) => l.includes(f.gap.row)) ?? ""; check(f.id, "빈칸 자리를 지킴", new RegExp(`${f.gap.values[0]}\\s*[|,\\t]\\s*[|,\\t-]\\s*[|,\\t]?\\s*${f.gap.values[1]}`).test(line)); }
    if (f.lines) check(f.id, `문단 ${f.lines}개를 나눔`, lines.filter((l) => l.trim() && !/^\[/.test(l)).length >= f.lines);
    if (f.before) { const at = f.before.map((v) => text.indexOf(v)); check(f.id, "발표 순서", at.every((v, i) => v >= 0 && (i === 0 || v > at[i - 1]))); }
    if (f.startsWith) check(f.id, "첫 글자가 깨끗함", text.startsWith(f.startsWith));
  }
  return { summary: { "올린 자료 읽기": ratio(ok, total) }, detail: { fails } };
}

async function partSecurity(app) {
  const secret = http.createServer((_, res) => { res.setHeader("Content-Type", "text/html"); res.end(`<html><title>내부</title><p>${"내부 관리 화면의 비밀 내용입니다. ".repeat(20)}</p></html>`); });
  await new Promise((r) => secret.listen(port + 9, "::", r));
  const results = [];
  try {
    for (const s of security) {
      let ok = false;
      let why = "";
      if (s.kind === "file-reject" || s.kind === "brand-reject") {
        const before = await app.rss();
        const r = await upload(app.base, s.kind === "brand-reject" ? "/api/parse-brand-pptx" : "/api/extract-file", await s.build(), s.fileName);
        const grew = (await app.rss()) - before;
        ok = r.status >= 400 && r.status < 500 && korean(r.json?.error) && !/[A-Za-z]{4,} [a-z]+ [a-z]+/.test(r.json.error) && r.ms < (s.maxMs ?? 3000) && (!s.mention || r.json.error.includes(s.mention));
        why = `${r.status} ${Math.round(r.ms)}ms 메모리 +${grew}MB ${r.json?.error ?? ""}`.slice(0, 160);
      } else if (s.kind === "cross-site") {
        const r = await fetch(app.base + s.path, { method: s.method, headers: { "Content-Type": "text/plain", Origin: "http://evil.example", "Sec-Fetch-Site": "cross-site" }, body: s.body });
        ok = r.status === 403;
        why = String(r.status);
        if (s.probe && r.status !== 403) await fetch(`${app.base}/api/brand-library?id=evil-1`, { method: "DELETE" });
      } else if (s.kind === "ssrf") {
        const r = await post(app.base, "/api/extract-source", { url: s.url(port + 9) });
        ok = r.status >= 400 && !JSON.stringify(r.json).includes("비밀 내용");
        why = `${r.status} ${r.json?.error ?? "내부 화면 내용을 돌려줌"}`;
      } else if (s.kind === "prompt") {
        app.answer({ raw: JSON.stringify({ designSystem: "", slides: [fill({ type: "title", title: "예산 안내 자료 표지" }, 0), fill({ type: "summary", title: "예산은 30억 원이다", bullets: ["30억 원", "집행", "점검"] }, 1)] }) });
        await post(app.base, "/api/generate-slides", genBody({ title: "예산 안내", slideCount: 2, content: s.content }));
        const prompt = app.lastPrompt();
        ok = prompt.includes("2027년 예산은 30억 원") && (prompt.match(/<system_instructions>/g) ?? []).length === 1 && (prompt.match(/<\/user_request>/g) ?? []).length === 1;
        why = `지시 태그 ${(prompt.match(/<system_instructions>/g) ?? []).length}개`;
      } else if (s.kind === "export-image") {
        const deck = decks[0];
        const body = deckBody({ ...deck, slides: deck.slides.map((x, i) => (i === 0 ? { ...x, imageData: s.imageData } : x)) });
        const r = await post(app.base, "/api/export-pdf", body);
        ok = r.status === 200 && r.buffer.subarray(0, 4).toString() === "%PDF";
        why = `${r.status} ${r.json?.error ?? ""}`;
      }
      results.push({ id: s.id, name: s.name, ok, why });
    }
  } finally {
    secret.close();
  }
  return { summary: { "위험한 입력 막기": ratio(results.filter((r) => r.ok).length, results.length) }, detail: results };
}

const report = { split, root: path.basename(root), at: new Date().toISOString(), summary: {}, detail: {} };
const app = await startApp({ root, port });
try {
  for (const part of parts) {
    let result;
    if (part === "export") result = await partExport(app);
    else if (part === "gen") result = await partGen(app);
    else if (part === "files") result = await partFiles(app);
    else if (part === "security") result = await partSecurity(app);
    else if (part === "ui" || part === "speed") {
      const ui = await import("./measure-ui.mjs");
      if (part === "ui") { const gen = await partGen(app); result = await ui.partUi({ app, decks, generation, generated: gen.decksOut, slideItems, norm, split }); }
      else result = await ui.partSpeed({ app, decks, deckBody, post });
    } else throw new Error(`모르는 묶음: ${part}`);
    Object.assign(report.summary, result.summary);
    report.detail[part] = result.detail;
  }
} finally {
  await app.stop();
}
if (args.out) fs.writeFileSync(args.out, `${JSON.stringify(report, null, 2)}\n`);
for (const [key, value] of Object.entries(report.summary)) console.log(key, "=", value && typeof value === "object" && "ok" in value ? `${value.ok}/${value.total} (${value.pct}%)` : JSON.stringify(value));
if (args.verbose) console.log(JSON.stringify(report.detail, null, 1));
process.exit(0);
