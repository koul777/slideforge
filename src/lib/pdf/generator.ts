import fs from "node:fs";
import path from "node:path";

import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

import { withoutControlCharacters } from "@/lib/control-characters";
import { wrapText } from "@/lib/text-fit";
import { renderSlideLayout, slideSizePresets } from "@/lib/pptx/layouts";
import { getPptTheme } from "@/lib/pptx/themes";
import type { ExportPptxRequest, GeneratedSlide } from "@/types";

import { PdfDeck, PdfSlideCanvas, type PdfFonts } from "./canvas";

const POINTS = 72;

const PROJECT_FONTS: Partial<Record<ExportPptxRequest["font"], [string, string]>> = {
  "Noto Sans KR": ["NotoSansKR-Regular.otf", "NotoSansKR-Bold.otf"],
  "IBM Plex Sans KR": ["IBMPlexSansKR-Regular.otf", "IBMPlexSansKR-Bold.otf"],
};

/** 운영체제에 들어 있는 한글 글꼴. 앞에서부터 있는 것을 쓴다. */
const SYSTEM_FONTS: Array<[string, string]> = [
  ["C:\\Windows\\Fonts\\malgun.ttf", "C:\\Windows\\Fonts\\malgunbd.ttf"],
  ["/usr/share/fonts/truetype/nanum/NanumGothic.ttf", "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf"],
  ["/System/Library/Fonts/Supplemental/AppleGothic.ttf", "/System/Library/Fonts/Supplemental/AppleGothic.ttf"],
  ["/Library/Fonts/Arial Unicode.ttf", "/Library/Fonts/Arial Unicode.ttf"],
];

function getFontCandidates(font: ExportPptxRequest["font"]) {
  const project = PROJECT_FONTS[font];
  const inProject = project
    ? ["public", "assets"].map((folder) => project.map((name) => path.join(process.cwd(), folder, "fonts", name)))
    : [];

  return [...inProject, ...SYSTEM_FONTS].filter(([regular]) => fs.existsSync(regular));
}

function hasNonBasicText(slides: GeneratedSlide[]) {
  return /[^\u0000-\u00ff]/.test(
    slides
      .flatMap((slide) => [
        slide.title,
        slide.subtitle ?? "",
        slide.notes,
        ...(slide.sourceRefs ?? []),
        ...slide.bullets,
        ...(slide.chart?.labels ?? []),
        slide.chart?.unit ?? "",
        ...(slide.kpiCards ?? []).flatMap((card) => [card.value, card.label, card.description ?? ""]),
      ])
      .join(""),
  );
}

async function loadFonts(pdf: PDFDocument, font: ExportPptxRequest["font"], slides: GeneratedSlide[]): Promise<PdfFonts> {
  pdf.registerFontkit(fontkit);

  for (const [regularPath, boldPath] of getFontCandidates(font)) {
    try {
      const embed = (file: string): Promise<PDFFont> => pdf.embedFont(fs.readFileSync(file), { subset: true });
      const regular = await embed(regularPath);
      const bold = boldPath !== regularPath && fs.existsSync(boldPath) ? await embed(boldPath) : regular;
      return { regular, bold };
    } catch {
      // 읽지 못하는 글꼴 파일이면 다음 후보로 넘어간다.
    }
  }

  // 배치 코드가 한글 안내 문구를 넣는 일이 있어, 한글 글꼴이 없으면 영문만 있는 자료도 확인하고 넘어간다.
  if (hasNonBasicText(slides)) {
    throw new Error(
      "PDF 한글 내보내기에 사용할 한글 폰트를 찾지 못했습니다. public/fonts에 NotoSansKR-Regular.otf를 추가하고 글꼴을 Noto Sans KR로 골라 주세요.",
    );
  }

  return {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  };
}

const NOTE_SIZE = 10;
const NOTE_MARGIN = 40;

function getNoteLines(deck: PdfDeck, slide: GeneratedSlide, width: number) {
  const text = [
    slide.notes.trim(),
    slide.sourceRefs?.length ? `Source refs: ${slide.sourceRefs.join(" / ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return text ? wrapText(text, NOTE_SIZE, width - NOTE_MARGIN * 2, false, deck.measure) : [];
}

const noteHeight = (lines: string[]) => (lines.length ? 54 + lines.length * NOTE_SIZE * 1.4 : 0);

export async function generatePdfBuffer(input: ExportPptxRequest) {
  const request = withoutControlCharacters(input);
  const pdf = await PDFDocument.create();
  const deck = new PdfDeck(pdf, await loadFonts(pdf, request.font, request.slides));
  const theme = getPptTheme(request.theme);
  const size = slideSizePresets[request.slideSize ?? "wide"];
  const width = size.width * POINTS;
  const slideHeight = size.height * POINTS;
  const notes = request.slides.map((slide) => (request.includeNotes ? getNoteLines(deck, slide, width) : []));
  // 노트는 슬라이드 아래에 모두 적는다. 쪽 크기가 들쭉날쭉하지 않게 가장 긴 노트에 맞추되, 아주 긴 노트는 그 쪽만 늘린다.
  const common = Math.min(Math.max(0, ...notes.map(noteHeight)), slideHeight * 0.6);

  pdf.setTitle(request.title);
  pdf.setCreator("SlideForge");

  for (const [index, slide] of request.slides.entries()) {
    const bottom = Math.max(common, noteHeight(notes[index]));
    const page = pdf.addPage([width, slideHeight + bottom]);
    const canvas = new PdfSlideCanvas(deck, page, index + 1, size, bottom);

    renderSlideLayout({
      slide: canvas,
      data: slide,
      theme,
      fontFace: request.font,
      size,
      deckRenderMode: request.deckRenderMode,
    });
    await canvas.flush(theme.background);

    if (notes[index].length) {
      page.drawText("발표자 노트", {
        x: NOTE_MARGIN, y: bottom - 26, size: 9, font: deck.fonts.bold, color: rgb(0.45, 0.5, 0.58),
      });
      notes[index].forEach((line, row) => {
        if (!line) return;
        page.drawText(line, {
          x: NOTE_MARGIN,
          y: bottom - 44 - row * NOTE_SIZE * 1.4,
          size: NOTE_SIZE,
          font: deck.fonts.regular,
          color: rgb(0.2, 0.24, 0.31),
        });
      });
    }
  }

  return Buffer.from(await pdf.save());
}

export function getDefaultPdfFileName(title: string) {
  const base = title.trim().replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, "_") || "SlideForge";

  return `${base}.pdf`;
}
