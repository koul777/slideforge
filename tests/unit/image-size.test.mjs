import assert from "node:assert/strict";
import test from "node:test";

import { createCanvas } from "@napi-rs/canvas";

import { readDataUrl, readImageInfo } from "../../src/lib/image-size.ts";

const canvas = createCanvas(123, 45);
canvas.getContext("2d").fillRect(0, 0, 60, 45);

for (const [type, mime] of [["png", "image/png"], ["jpeg", "image/jpeg"], ["webp", "image/webp"]]) {
  test(`${type} 크기를 읽는다`, () => {
    assert.deepEqual(readImageInfo(canvas.toBuffer(mime)), { type, width: 123, height: 45 });
    const url = `data:${mime};base64,${canvas.toBuffer(mime).toString("base64")}`;
    assert.equal(readDataUrl(url)?.info.width, 123);
  });
}

test("이름은 png인데 내용이 다르면 내용 기준으로 읽거나 null", () => {
  const jpeg = canvas.toBuffer("image/jpeg").toString("base64");
  assert.equal(readDataUrl(`data:image/png;base64,${jpeg}`)?.info.type, "jpeg");
  assert.equal(readDataUrl("data:image/png;base64,AAAA"), null);
  assert.equal(readDataUrl("data:text/html;base64,PGI+"), null);
  assert.equal(readImageInfo(Buffer.from([0xff, 0xd8, 0xff])), null);
});

test("중간에 잘린 PNG는 어느 길이든 읽지 않는다", () => {
  const png = canvas.toBuffer("image/png");
  for (let length = 0; length < png.length - 4; length += 1) assert.equal(readImageInfo(png.subarray(0, length)), null, `${length}바이트`);
});
