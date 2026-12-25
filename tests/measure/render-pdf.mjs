// PDF를 눈으로 보기 위한 그림으로 바꾼다. node tests/measure/render-pdf.mjs 파일.pdf 결과폴더 [배율]
import fs from "node:fs";
import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const [, , file, dir, scale = "1"] = process.argv;
fs.mkdirSync(dir, { recursive: true });
const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
for (let n = 1; n <= doc.numPages; n += 1) {
  const page = await doc.getPage(n);
  const viewport = page.getViewport({ scale: Number(scale) });
  const canvas = createCanvas(viewport.width, viewport.height);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  fs.writeFileSync(path.join(dir, `${path.basename(file, ".pdf")}-${String(n).padStart(2, "0")}.png`), canvas.toBuffer("image/png"));
}
