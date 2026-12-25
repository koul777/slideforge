import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

export async function readPdf(buffer) {
  const doc = await getDocument({ data: new Uint8Array(buffer), useSystemFonts: false, verbosity: 0 }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    const page = await doc.getPage(n);
    const { width, height } = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items = content.items.filter((i) => i.str?.trim()).map((i) => {
      const size = Math.hypot(i.transform[2], i.transform[3]) || Math.hypot(i.transform[0], i.transform[1]);
      return { text: i.str, x: i.transform[4], y: height - i.transform[5] - size * 0.88, w: i.width, h: size * 1.08, size };
    });
    const ops = await page.getOperatorList();
    const images = ops.fnArray.filter((f) => f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject).length;
    pages.push({ width, height, items, images });
  }
  await doc.destroy();
  return pages;
}

export function pdfProblems(page) {
  const problems = [];
  const short = (t) => (t.length > 18 ? `${t.slice(0, 18)}…` : t);
  for (const i of page.items) {
    if (i.x < -1 || i.x + i.w > page.width + 1 || i.y < -1 || i.y + i.h > page.height + 1) problems.push(`쪽 밖: ${short(i.text)}`);
  }
  for (let a = 0; a < page.items.length; a += 1) {
    for (let b = a + 1; b < page.items.length; b += 1) {
      const p = page.items[a];
      const q = page.items[b];
      const dx = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
      const dy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
      if (dx > 2 && dy > Math.min(p.h, q.h) * 0.3) problems.push(`겹침: ${short(p.text)} / ${short(q.text)}`);
    }
  }
  return problems;
}
