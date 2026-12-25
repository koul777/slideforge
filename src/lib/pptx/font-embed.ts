import fs from "node:fs";
import path from "node:path";

import type { FontOption } from "@/types";

import { getPptFontFace } from "./themes";

const FONT_FILES: Partial<Record<FontOption, string>> = {
  "Noto Sans KR": "NotoSansKR-Regular.otf",
  "IBM Plex Sans KR": "IBMPlexSansKR-Regular.otf",
};

function getFontPath(fileName: string) {
  const candidates = [
    path.join(process.cwd(), "public", "fonts", fileName),
    path.join(process.cwd(), "assets", "fonts", fileName),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * pptxgenjs v4는 registerFont 미지원 — OTF 존재 여부를 감지하고
 * PowerPoint가 인식할 서체 이름을 반환합니다. PPTX의 글꼴 칸에는 이름 하나만 적을 수 있습니다.
 * "Pretendard, Malgun Gothic"처럼 적으면 그런 이름의 글꼴을 찾다가 실패합니다.
 * (향후 zip 레벨 임베딩은 P2)
 */
export function resolvePptFont(font: FontOption, embedFonts = true) {
  const fontFace = getPptFontFace(font);
  const fileName = embedFonts ? FONT_FILES[font] : undefined;
  const fontPath = fileName ? getFontPath(fileName) : null;

  return {
    embedded: Boolean(fontPath),
    fontPath,
    fontFace,
  };
}

export function listAvailableEmbeddedFonts() {
  return Object.entries(FONT_FILES)
    .filter(([, fileName]) => fileName && getFontPath(fileName))
    .map(([font]) => font as FontOption);
}

/** @deprecated use resolvePptFont */
export function registerEmbeddedFonts(pptx: unknown, font: FontOption, embedFonts = true) {
  void pptx;
  return resolvePptFont(font, embedFonts);
}
