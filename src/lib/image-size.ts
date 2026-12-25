/** 그림 파일 머리 부분에서 형식과 가로·세로 크기를 읽는다. 알 수 없거나 깨졌으면 null. */
export interface ImageInfo {
  type: "png" | "jpeg" | "gif" | "webp";
  width: number;
  height: number;
}

function jpegSize(bytes: Buffer) {
  let at = 2;

  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];

    if (marker === 0xff) {
      at += 1;
    } else if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    } else {
      at += 2 + bytes.readUInt16BE(at + 2);
    }
  }

  return null;
}

function webpSize(bytes: Buffer) {
  const kind = bytes.toString("latin1", 12, 16);

  if (kind === "VP8X") return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  if (kind === "VP8 ") return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8L") {
    const bits = bytes.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }

  return null;
}

/** PNG 조각이 끝까지 다 있는지 본다. 중간에 잘린 PNG를 PDF에 넣으면 해석기가 끝나지 않고 서버가 멈춘다. */
function isCompletePng(bytes: Buffer) {
  let at = 8;
  let hasPixels = false;

  while (at + 12 <= bytes.length) {
    const kind = bytes.toString("latin1", at + 4, at + 8);
    if (kind === "IEND") return hasPixels;
    if (kind === "IDAT") hasPixels = true;
    at += 12 + bytes.readUInt32BE(at);
  }

  return false;
}

export function readImageInfo(bytes: Buffer): ImageInfo | null {
  let type: ImageInfo["type"];
  let size: { width: number; height: number } | null = null;

  if (bytes.length > 33 && bytes.toString("latin1", 1, 4) === "PNG" && bytes.toString("latin1", 12, 16) === "IHDR") {
    type = "png";
    size = isCompletePng(bytes) ? { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) } : null;
  } else if (bytes.length > 20 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    type = "jpeg";
    size = jpegSize(bytes);
  } else if (bytes.length > 10 && /^GIF8[79]a/.test(bytes.toString("latin1", 0, 6))) {
    type = "gif";
    size = { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
  } else if (bytes.length > 30 && bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") {
    type = "webp";
    size = webpSize(bytes);
  } else {
    return null;
  }

  return size && size.width > 0 && size.height > 0 ? { type, ...size } : null;
}

export function readDataUrl(dataUrl: string) {
  const match = /^data:image\/[a-z0-9.+-]+;base64,/i.exec(dataUrl.slice(0, 80));

  if (!match) {
    return null;
  }

  const bytes = Buffer.from(dataUrl.slice(match[0].length), "base64");
  const info = readImageInfo(bytes);
  return info ? { bytes, info } : null;
}
