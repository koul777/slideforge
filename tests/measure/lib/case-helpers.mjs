import zlib from "node:zlib";

export function slide(slideNumber, type, title, extra = {}) {
  return {
    id: `case-${slideNumber}`,
    slideNumber,
    type,
    title,
    subtitle: extra.subtitle ?? "",
    bullets: extra.bullets ?? [],
    notes: extra.notes ?? `${title}. 근거: 지어낸 시험 자료. 가정: 실제 값이 아니다.`,
    sourceRefs: extra.sourceRefs ?? ["시험 자료"],
    ...(extra.chart ? { chart: extra.chart } : {}),
    ...(extra.kpiCards ? { kpiCards: extra.kpiCards } : {}),
    ...(extra.imageData ? { imageData: extra.imageData } : {}),
  };
}

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let k = 0; k < 8; k += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const head = Buffer.from(type, "latin1");
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  head.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([head, data])), 8 + data.length);
  return out;
}

/** 단색 PNG. 크기를 바꿔 가로·세로 비율이 다른 그림을 만든다. */
export function png(width, height, [r, g, b]) {
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x += 1) row.set([r, g, b], 1 + x * 3);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const bytes = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(Buffer.concat(Array.from({ length: height }, () => row)))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${bytes.toString("base64")}`;
}
