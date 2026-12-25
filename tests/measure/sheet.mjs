// 여러 그림을 한 장에 모아 본다. node tests/measure/sheet.mjs 결과.png 열수 그림...
import fs from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const [, , out, cols, ...files] = process.argv;
const images = await Promise.all(files.map((file) => loadImage(file)));
const w = Math.max(...images.map((i) => i.width)) + 8;
const h = Math.max(...images.map((i) => i.height)) + 8;
const canvas = createCanvas(w * Number(cols), h * Math.ceil(images.length / Number(cols)));
const context = canvas.getContext("2d");
context.fillStyle = "#888";
context.fillRect(0, 0, canvas.width, canvas.height);
images.forEach((image, i) => context.drawImage(image, (i % cols) * w + 4, Math.floor(i / cols) * h + 4));
fs.writeFileSync(out, canvas.toBuffer("image/png"));
