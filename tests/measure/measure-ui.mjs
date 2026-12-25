// 화면 지표: 넘치는 장, 글자 보존, 원문에 없는 숫자 알림, 새로 고침·불러오기 보존
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { launch, mainPreview, open, pickSlide, screenProblems, stateOf } from "./lib/ui.mjs";

const ratio = (ok, total) => ({ ok, total, pct: total ? Math.round((ok / total) * 1000) / 10 : null });

export async function partUi({ app, decks, generation, generated, slideItems, norm, split }) {
  const { persistence } = await import(`./cases-ui.${split}.mjs`);
  const browser = await launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "slideforge-ui-"));
  const out = { overflow: [], small: [], missing: [], locked: [], numbers: { missed: [], falseAlarm: [] }, persistence: [], errors: [] };
  let slides = 0; let items = 0; let lost = 0; let locked = 0; let invented = 0; let derived = 0;
  const plain = (v) => norm(v).replace(/(?<=\d),(?=\d{3})/g, "");
  // 맥이 붐빌 때 나눠 돌린다. UI_ONLY=screens,numbers,persistence 가운데 골라 적는다.
  const only = (process.env.UI_ONLY ?? "screens,numbers,persistence").split(",");
  try {
    for (const deck of only.includes("screens") ? decks : []) {
      // 맑은 고딕은 한글 폭이 1em이다. 같은 폭인 AppleGothic으로 한 번 더 본다.
      // 1536×864는 1920×1080 노트북을 125%로 쓸 때의 화면이고, 이때 미리보기가 가장 좁아진다.
      for (const fallback of [false, true]) {
        const { context, page } = await open(browser, app.base, stateOf({ slides: deck.slides, theme: deck.theme, font: deck.font }), fallback ? { width: 1536, height: 864 } : undefined);
        page.on("pageerror", (e) => out.errors.push(String(e).slice(0, 200)));
        if (fallback) await page.addStyleTag({ content: "[data-slide-theme], [data-slide-theme] *{font-family:AppleGothic,'Malgun Gothic' !important}" });
        await page.waitForTimeout(400);
        for (let i = 0; i < deck.slides.length; i += 1) {
          await pickSlide(page, i);
          await page.waitForTimeout(120);
          const preview = await mainPreview(page);
          const at = `${deck.id}-${i + 1}`;
          const { problems, small, text } = await screenProblems(preview);
          if (problems.length && !out.overflow.some((o) => o.at === at)) out.overflow.push({ at, font: fallback ? "malgun" : "pretendard", count: problems.length, first: problems[0] });
          if (small.length && !out.small.some((o) => o.at === at)) out.small.push({ at, first: small[0] });
          if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); if (!fallback) await preview.screenshot({ path: `${process.env.SHOTS}/${at}.png` }); }
          if (fallback) continue;
          slides += 1;
          const wanted = slideItems(deck.slides[i]);
          items += wanted.length;
          const seen = plain(text);
          const has = (item) => seen.includes(plain(item)) || (/[:：]/.test(item) && item.split(/[:：]\s*/).every((p) => seen.includes(plain(p))));
          const gone = wanted.filter((item) => !has(item));
          lost += gone.length;
          if (gone.length) out.missing.push({ at, lost: gone });
          // 화면에서 바로 고칠 수 있는 글자인지
          const editable = plain((await preview.locator("button[title='클릭하여 편집'], input, textarea").evaluateAll((n) => n.map((e) => e.value ?? e.textContent))).join("\n") + "\n" + (await preview.locator("button[title='클릭하여 편집']").allTextContents()).join("\n"));
          const stuck = wanted.filter((item) => !editable.includes(plain(item)) && !(/[:：]/.test(item) && item.split(/[:：]\s*/).every((p) => editable.includes(plain(p)))));
          locked += stuck.length;
          if (stuck.length) out.locked.push({ at, items: stuck.slice(0, 3) });
        }
        await context.close();
      }
    }
    for (const c of only.includes("numbers") ? generation : []) {
      const { context, page } = await open(browser, app.base, stateOf({ slides: generated[c.id], content: c.content, title: c.title }));
      const body = await page.locator("body").innerText();
      const alerts = body.split("\n").filter((line) => line.includes("원문에 없는") || line.includes("원문에서 찾지 못한"));
      const near = alerts.join("\n") + "\n" + body.split("\n").filter((_, i, all) => /원문에 없는|원문에서 찾지 못한/.test(all[i - 1] ?? "") || /원문에 없는|원문에서 찾지 못한/.test(all[i - 2] ?? "")).join("\n");
      for (const n of c.invented) { invented += 1; if (!plain(near).includes(plain(n).replace(/[^\d.,억만]+$/, ""))) out.numbers.missed.push(`${c.id}: ${n}`); }
      for (const n of c.derived) { derived += 1; if (alerts.length && new RegExp(`(?<![\\d.])${plain(n).match(/[\d.]+/)[0].replace(".", "\\.")}(?![\\d.])`).test(plain(near))) out.numbers.falseAlarm.push(`${c.id}: ${n}`); }
      await context.close();
    }
    for (const p of only.includes("persistence") ? persistence : []) {
      const contexts = [];
      let result;
      try {
        result = await p.run({ app, tmp, fs, start: async (state) => { const o = await open(browser, app.base, stateOf(state)); contexts.push(o.context); return o; } });
      } catch (error) { result = { ok: false, why: `시험 오류: ${String(error).split("\n")[0].slice(0, 160)}` }; }
      out.persistence.push({ id: p.id, name: p.name, ...result });
      for (const c of contexts) await c.close();
    }
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return {
    summary: {
      "화면 넘치는 장": ratio(out.overflow.length, slides), "화면 8.5pt보다 작은 글자 장": ratio(out.small.length, slides), "화면 글자 보존": ratio(items - lost, items), "화면에서 바로 고칠 수 있는 글자": ratio(items - locked, items),
      "원문에 없는 숫자를 알림": ratio(invented - out.numbers.missed.length, invented), "숫자 헛알림": ratio(out.numbers.falseAlarm.length, derived),
      "새로 고침·불러오기 보존": ratio(out.persistence.filter((p) => p.ok).length, out.persistence.length), "화면 오류": out.errors.length,
    },
    detail: out,
  };
}

/** 30장짜리 자료로 첫 화면, 자료 열기, 내보내기 시간을 잰다. */
export async function partSpeed({ app, decks, deckBody, post }) {
  const all = decks.flatMap((d) => d.slides);
  const slides = Array.from({ length: 30 }, (_, i) => ({ ...all[i % all.length], id: `speed-${i}`, slideNumber: i + 1 }));
  const browser = await launch();
  try {
    const first = await open(browser, app.base, null);
    const firstMs = await first.page.evaluate(() => { const p = performance.getEntriesByName("first-contentful-paint")[0]; return Math.round(p?.startTime ?? 0); });
    await first.context.close();
    const t = performance.now();
    const deck = await open(browser, app.base, stateOf({ slides, theme: "corporate-navy" }));
    await deck.page.locator("[data-slide-theme]").nth(30).waitFor();
    const openMs = Math.round(performance.now() - t);
    // 다른 작업이 CPU를 나눠 쓰면 시계 시간이 크게 흔들린다. 화면 스레드가 실제로 쓴 CPU 시간도 잰다.
    const cpu = await deck.page.context().newCDPSession(deck.page);
    await cpu.send("Performance.enable", { timeDomain: "threadTicks" });
    await cpu.send("Performance.disable");
    await cpu.send("Performance.enable", { timeDomain: "threadTicks" });
    const cpuMs = async () => (await cpu.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value * 1000;
    const beforeReload = await cpuMs();
    await deck.page.reload();
    await deck.page.locator("[data-slide-theme]").nth(30).waitFor();
    const openCpuMs = Math.round((await cpuMs()) - beforeReload);
    const beforePicks = await cpuMs();
    const picks = [];
    for (let i = 1; i < 12; i += 1) { const s = performance.now(); await pickSlide(deck.page, i); picks.push(performance.now() - s - 60); }
    const pickCpuMs = Math.round(((await cpuMs()) - beforePicks) / 11);
    await deck.context.close();
    const body = deckBody({ slides, theme: "corporate-navy", font: "Pretendard", name: "속도 측정" });
    const pptx = await post(app.base, "/api/export-pptx", body);
    const pdf = await post(app.base, "/api/export-pdf", body);
    picks.sort((a, b) => a - b);
    return { summary: { firstMs, openMs, openCpuMs, pickCpuMs, pickMs: Math.round(picks[5]), pptxMs: Math.round(pptx.ms), pdfMs: Math.round(pdf.ms), pptxKB: Math.round(pptx.buffer.length / 1024), pdfKB: Math.round(pdf.buffer.length / 1024) }, detail: { pptx: pptx.status, pdf: pdf.status } };
  } finally { await browser.close(); }
}
