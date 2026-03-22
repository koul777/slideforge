import PptxGenJS from "pptxgenjs";

import type { ExportPptxRequest, ExportSlideSize } from "@/types";

import { renderSlideLayout, slideSizePresets } from "./layouts";
import { getPptFallbackFontFace, getPptTheme } from "./themes";

function normalizeOutputToBuffer(output: string | ArrayBuffer | Blob | Uint8Array) {
  if (output instanceof Uint8Array) {
    return Buffer.from(output);
  }

  if (output instanceof ArrayBuffer) {
    return Buffer.from(new Uint8Array(output));
  }

  if (typeof Blob !== "undefined" && output instanceof Blob) {
    throw new Error("Blob output is not supported in the Node.js export runtime.");
  }

  if (typeof output === "string") {
    return Buffer.from(output, "binary");
  }

  throw new Error("지원되지 않는 PPTX 출력 형식입니다.");
}

function getMasterName(themeId: string, slideSize: ExportSlideSize) {
  return `hrkim-ppt-${themeId}-${slideSize}`;
}

function defineThemeMaster(
  pptx: PptxGenJS,
  themeId: ExportPptxRequest["theme"],
  slideSize: ExportSlideSize,
) {
  const theme = getPptTheme(themeId);
  const size = slideSizePresets[slideSize];

  pptx.defineSlideMaster({
    title: getMasterName(themeId, slideSize),
    background: {
      color: theme.background,
    },
    objects: [
      {
        rect: {
          x: 0,
          y: 0,
          w: size.width,
          h: size.height,
          fill: {
            color: theme.backgroundAlt,
            transparency: 92,
          },
          line: {
            color: theme.backgroundAlt,
            transparency: 100,
          },
        },
      },
    ],
  });
}

function createBaseFileName(title: string) {
  const raw = title.trim() || "HRKIM_Presentation";

  return `${raw}_HRKIM_PPT`;
}

export function sanitizePptFileName(fileName: string) {
  const sanitized = fileName
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\.+$/g, "")
    .trim();

  const safeName = sanitized || "HRKIM_Presentation";

  return safeName.toLowerCase().endsWith(".pptx") ? safeName : `${safeName}.pptx`;
}

export function getDefaultExportFileName(title: string) {
  return sanitizePptFileName(createBaseFileName(title));
}

export async function generatePptxBuffer({
  slides,
  theme: themeId,
  font,
  title,
  slideSize = "wide",
  includeNotes = true,
}: ExportPptxRequest) {
  const pptx = new PptxGenJS();
  const fontFace = getPptFallbackFontFace(font);
  const size = slideSizePresets[slideSize];
  const masterName = getMasterName(themeId, slideSize);

  pptx.layout = size.layout;
  pptx.author = "HRKIM PPT 생성기";
  pptx.company = "HRKIM PPT 생성기";
  pptx.subject = title;
  pptx.title = title;
  pptx.theme = {
    headFontFace: fontFace,
    bodyFontFace: fontFace,
  };

  defineThemeMaster(pptx, themeId, slideSize);

  slides.forEach((slideData) => {
    const slide = pptx.addSlide({ masterName });

    renderSlideLayout({
      slide,
      data: slideData,
      theme: getPptTheme(themeId),
      fontFace,
      size,
    });

    if (includeNotes && slideData.notes.trim()) {
      slide.addNotes(slideData.notes);
    }
  });

  const output = await pptx.write({
    outputType: "nodebuffer",
    compression: true,
  });

  return normalizeOutputToBuffer(output);
}
