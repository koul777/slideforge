import PptxGenJS from "pptxgenjs";

import type { ExportPptxRequest, ExportSlideSize } from "@/types";

import { withoutControlCharacters } from "@/lib/control-characters";

import { renderSlideLayout, slideSizePresets } from "./layouts";
import { resolvePptFont } from "./font-embed";
import { embedFontInPptxBuffer } from "./font-zip-embed";
import { getPptTheme } from "./themes";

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

export async function generatePptxBuffer(request: ExportPptxRequest) {
  const {
    slides,
    theme: themeId,
    font,
    title,
    slideSize = "wide",
    includeNotes = true,
    embedFonts = true,
    deckRenderMode = "editable",
  } = withoutControlCharacters(request);
  const pptx = new PptxGenJS();
  const { fontFace: resolvedFontFace } = resolvePptFont(font, embedFonts);
  const size = slideSizePresets[slideSize];
  const masterName = getMasterName(themeId, slideSize);

  pptx.layout = size.layout;
  pptx.author = "SlideForge";
  pptx.company = "SlideForge";
  pptx.subject = title;
  pptx.title = title;
  pptx.theme = {
    headFontFace: resolvedFontFace,
    bodyFontFace: resolvedFontFace,
  };

  defineThemeMaster(pptx, themeId, slideSize);

  slides.forEach((slideData) => {
    const slide = pptx.addSlide({ masterName });

    renderSlideLayout({
      slide,
      data: slideData,
      theme: getPptTheme(themeId),
      fontFace: resolvedFontFace,
      size,
      deckRenderMode,
    });

    const noteBlocks = [
      slideData.notes.trim(),
      slideData.sourceRefs?.length
        ? `Source refs:\n${slideData.sourceRefs.map((ref) => `- ${ref}`).join("\n")}`
        : "",
    ].filter(Boolean);

    if (includeNotes && noteBlocks.length > 0) {
      slide.addNotes(noteBlocks.join("\n\n"));
    }
  });

  const output = await pptx.write({
    outputType: "nodebuffer",
    compression: true,
  });

  let buffer = normalizeOutputToBuffer(output);

  if (embedFonts) {
    const embedded = await embedFontInPptxBuffer(buffer, font);

    if (embedded.embedded) {
      buffer = Buffer.from(embedded.buffer);
    }
  }

  return buffer;
}
