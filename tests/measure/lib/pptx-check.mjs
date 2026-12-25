// 내보낸 PPTX를 풀어 글자 위치와 크기를 계산한다. PowerPoint가 파일을 처음 열 때는 fontScale이 없으면 글자를 줄이지 않는다.
import JSZip from "jszip";
import { PROFILES, textWidth, wrap } from "./text-metrics.mjs";

const EMU = 12700;
const unescape = (v) => v.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const num = (xml, re, fallback = 0) => { const m = xml.match(re); return m ? Number(m[1]) : fallback; };

export async function readPptx(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const order = [...(await zip.file("ppt/presentation.xml").async("string")).matchAll(/<p:sldId [^>]*r:id="([^"]+)"/g)].map((m) => m[1]);
  const rels = await zip.file("ppt/_rels/presentation.xml.rels").async("string");
  const size = (await zip.file("ppt/presentation.xml").async("string")).match(/<p:sldSz cx="(\d+)" cy="(\d+)"/);
  const page = { w: Number(size[1]) / EMU, h: Number(size[2]) / EMU };
  const slides = [];
  for (const id of order) {
    const target = rels.match(new RegExp(`<Relationship [^>]*Id="${id}"[^>]*>`))[0].match(/Target="([^"]+)"/)[1];
    const path = `ppt/${target}`;
    const xml = await zip.file(path).async("string");
    const relPath = path.replace("slides/", "slides/_rels/") + ".rels";
    const slideRels = zip.file(relPath) ? await zip.file(relPath).async("string") : "";
    const shapes = [...xml.matchAll(/<p:(sp|pic|graphicFrame|cxnSp)>([\s\S]*?)<\/p:\1>/g)].map(([, tag, body]) => parseShape(tag, body));
    const charts = [];
    for (const rel of slideRels.matchAll(/Target="[^"]*\/charts\/(chart\d+\.xml)"/g)) charts.push(parseChart(await zip.file(`ppt/charts/${rel[1]}`).async("string")));
    const notesTarget = slideRels.match(/Target="\.\.\/(notesSlides\/[^"]+)"/);
    const notes = notesTarget ? [...(await zip.file(`ppt/${notesTarget[1]}`).async("string")).matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => unescape(m[1])).join("\n") : "";
    const images = [];
    for (const pic of shapes.filter((s) => s.tag === "pic")) {
      const media = slideRels.match(new RegExp(`<Relationship [^>]*Id="${pic.embed}"[^>]*>`))?.[0].match(/Target="\.\.\/([^"]+)"/)?.[1];
      images.push({ ...pic, bytes: media && zip.file(`ppt/${media}`) ? (await zip.file(`ppt/${media}`).async("nodebuffer")) : null });
    }
    slides.push({ page, shapes, charts, notes, images, xml });
  }
  return { page, slides };
}

function parseShape(tag, xml) {
  const off = xml.match(/<a:off x="(-?\d+)" y="(-?\d+)"\/>/);
  const ext = xml.match(/<a:ext cx="(\d+)" cy="(\d+)"\/>/);
  const box = off && ext ? { x: off[1] / EMU, y: off[2] / EMU, w: ext[1] / EMU, h: ext[2] / EMU } : { x: 0, y: 0, w: 0, h: 0 };
  const spPr = xml.match(/<p:spPr>([\s\S]*?)<\/p:spPr>/)?.[1] ?? "";
  const fill = spPr.match(/<a:solidFill><a:srgbClr val="([0-9A-F]{6})"/i)?.[1];
  const alpha = num(spPr.match(/<a:solidFill>[\s\S]*?<\/a:solidFill>/)?.[0] ?? "", /<a:alpha val="(\d+)"/, 100000) / 100000;
  const body = xml.match(/<p:txBody>([\s\S]*?)<\/p:txBody>/)?.[1] ?? "";
  const bodyPr = body.match(/<a:bodyPr([^>]*)>([\s\S]*?)<\/a:bodyPr>|<a:bodyPr([^>]*)\/>/);
  const attrs = bodyPr?.[1] ?? bodyPr?.[3] ?? "";
  const paragraphs = [...body.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)].map(([, p]) => ({
    text: [...p.matchAll(/<a:t>([^<]*)<\/a:t>|<a:br\/?>/g)].map((m) => (m[1] === undefined ? "\n" : unescape(m[1]))).join(""),
    size: num(p, / sz="(\d+)"/, 1800) / 100,
    bold: / b="1"/.test(p),
    spacing: p.match(/<a:lnSpc><a:spcPts val="(\d+)"/) ? { pts: num(p, /<a:spcPts val="(\d+)"/) / 100 } : { pct: num(p, /<a:lnSpc><a:spcPct val="(\d+)"/, 100000) / 100000 },
  }));
  const isSlideNumber = /type="slidenum"/.test(body) || /<p:ph[^>]*type="sldNum"/.test(xml);
  return {
    tag, ...box, rot: num(xml, /<a:xfrm[^>]* rot="(-?\d+)"/), fill, alpha, geom: xml.match(/<a:prstGeom prst="(\w+)"/)?.[1],
    embed: xml.match(/r:embed="([^"]+)"/)?.[1],
    crop: xml.match(/<a:srcRect([^>]*)\/>/)?.[1] ?? "",
    fonts: [...new Set([...xml.matchAll(/typeface="([^"]+)"/g)].map((m) => m[1]))],
    inset: { l: num(attrs, /lIns="(\d+)"/, 91440) / EMU, r: num(attrs, /rIns="(\d+)"/, 91440) / EMU, t: num(attrs, /tIns="(\d+)"/, 45720) / EMU, b: num(attrs, /bIns="(\d+)"/, 45720) / EMU },
    anchor: attrs.match(/anchor="(\w+)"/)?.[1] ?? "t",
    scale: num(body, /<a:normAutofit[^>]*fontScale="(\d+)"/, 100000) / 100000,
    paragraphs, isSlideNumber, text: isSlideNumber ? "" : paragraphs.map((p) => p.text).join("\n").trim(),
  };
}

function parseChart(xml) {
  const cache = (tag) => [...(xml.match(new RegExp(`<c:${tag}>([\\s\\S]*?)</c:${tag}>`))?.[1] ?? "").matchAll(/<c:pt idx="\d+"[^>]*><c:v>([^<]*)<\/c:v>/g)].map((m) => unescape(m[1]));
  const points = [...xml.matchAll(/<c:dPt>[\s\S]*?<a:srgbClr val="([0-9A-F]{6})"/gi)].map((m) => m[1].toUpperCase());
  const series = xml.match(/<c:ser>[\s\S]*?<c:spPr>[\s\S]*?<a:srgbClr val="([0-9A-F]{6})"/i)?.[1]?.toUpperCase();
  const showsValues = [...xml.matchAll(/<c:(showVal|showPercent) val="(\d)"/g)].some((m) => m[2] === "1");
  const type = xml.match(/<c:(barChart|lineChart|pieChart|doughnutChart)>/)?.[1];
  return { type, labels: cache("cat"), values: cache("val").map(Number), colors: points.length ? points : series ? [series] : [], showsValues };
}

/** 글자가 실제로 차지하는 네모(pt). 회전한 도형은 글자가 없어 다루지 않는다. */
function textRect(shape, profile) {
  const width = shape.w - shape.inset.l - shape.inset.r;
  let height = 0;
  let widest = 0;
  let minSize = Infinity;
  for (const p of shape.paragraphs) {
    const size = p.size * shape.scale;
    const lines = wrap(p.text, size, width + 0.5, profile, p.bold);
    height += lines.length * (p.spacing.pts ?? size * profile.lineHeight * p.spacing.pct);
    widest = Math.max(widest, ...lines.map((line) => textWidth(line, size, profile, p.bold)));
    minSize = Math.min(minSize, size);
  }
  const top = shape.anchor === "ctr" ? shape.y + shape.inset.t + (shape.h - shape.inset.t - shape.inset.b - height) / 2 : shape.anchor === "b" ? shape.y + shape.h - shape.inset.b - height : shape.y + shape.inset.t;
  return { x: shape.x + shape.inset.l, y: top, w: Math.min(widest, width), h: height, minSize };
}

/** 한 장에서 글자가 칸이나 화면을 벗어나거나 서로 겹치는 곳을 찾는다. */
export function layoutProblems(slide, profileName) {
  const profile = PROFILES[profileName];
  const problems = [];
  const texts = slide.shapes.filter((s) => s.text).map((s) => ({ shape: s, rect: textRect(s, profile) }));
  // 타원은 글을 담는 칸으로 쓰지 않는다. 배경 장식이라 글이 걸쳐도 넘친 것이 아니다.
  const panels = slide.shapes.filter((s) => s.tag === "sp" && s.geom !== "ellipse" && !s.text && s.fill && s.w * s.h > 36 * 72 && s.w < slide.page.w * 0.98);
  const short = (t) => (t.length > 18 ? `${t.slice(0, 18)}…` : t);
  for (const { shape, rect } of texts) {
    if (rect.y < -1 || rect.y + rect.h > slide.page.h + 1 || rect.x + rect.w > slide.page.w + 1) problems.push(`화면 밖: ${short(shape.text)}`);
    const home = panels.filter((p) => p.rot === 0 && rect.x >= p.x - 1 && rect.x <= p.x + p.w && shape.y >= p.y - 1 && shape.y <= p.y + p.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    if (home && rect.y + rect.h > home.y + home.h + 1) problems.push(`칸 밖: ${short(shape.text)}`);
  }
  for (let i = 0; i < texts.length; i += 1) {
    for (let j = i + 1; j < texts.length; j += 1) {
      const a = texts[i].rect;
      const b = texts[j].rect;
      const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (dx > 2 && dy > 2) problems.push(`겹침: ${short(texts[i].shape.text)} / ${short(texts[j].shape.text)}`);
    }
  }
  // 제목 밑줄 같은 얇은 선이 글자를 가로지르는 경우
  const rules = slide.shapes.filter((s) => s.tag === "sp" && !s.text && s.fill && s.rot === 0 && s.h <= 8 && s.w > 20);
  for (const { shape, rect } of texts) {
    for (const rule of rules) {
      const dx = Math.min(rect.x + rect.w, rule.x + rule.w) - Math.max(rect.x, rule.x);
      const dy = Math.min(rect.y + rect.h, rule.y + rule.h) - Math.max(rect.y, rule.y);
      if (dx > 3 && dy > 2) problems.push(`선이 글자를 지나감: ${short(shape.text)}`);
    }
  }
  const small = texts.filter(({ shape, rect }) => rect.minSize < 9 && shape.text !== "SlideForge").map(({ shape, rect }) => `${rect.minSize.toFixed(1)}pt: ${short(shape.text)}`);
  return { problems, small };
}
