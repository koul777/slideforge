import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import type { ExportPptxRequest, GeneratedSlide } from "@/types";

const PAGE_WIDTH = 792;
const PAGE_HEIGHT = 446;

function parseDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);

  if (!match) {
    return null;
  }

  return {
    mime: match[1],
    bytes: Buffer.from(match[2], "base64"),
  };
}

async function embedSlideImage(pdf: PDFDocument, imageData: string) {
  const parsed = parseDataUrl(imageData);

  if (!parsed) {
    return null;
  }

  if (parsed.mime.includes("png")) {
    return pdf.embedPng(parsed.bytes);
  }

  if (parsed.mime.includes("jpeg") || parsed.mime.includes("jpg")) {
    return pdf.embedJpg(parsed.bytes);
  }

  return null;
}

function wrapText(text: string, maxChars: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;

    if (next.length > maxChars) {
      if (current) {
        lines.push(current);
      }

      current = word;
    } else {
      current = next;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

async function drawSlidePage(
  pdf: PDFDocument,
  slide: GeneratedSlide,
  fonts: { bold: Awaited<ReturnType<PDFDocument["embedFont"]>>; regular: Awaited<ReturnType<PDFDocument["embedFont"]>> },
  options: { includeNotes: boolean; deckTitle: string; deckRenderMode?: ExportPptxRequest["deckRenderMode"] },
) {
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const margin = 48;
  const imageDeck = options.deckRenderMode === "image-deck" && slide.imageData;

  if (imageDeck) {
    const image = await embedSlideImage(pdf, slide.imageData!);

    if (image) {
      page.drawImage(image, { x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT });
    }

    return;
  }

  let y = PAGE_HEIGHT - margin;

  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 6,
    width: PAGE_WIDTH,
    height: 6,
    color: rgb(0.05, 0.11, 0.2),
  });

  page.drawText(`${slide.slideNumber}`, {
    x: margin,
    y: y - 8,
    size: 10,
    font: fonts.regular,
    color: rgb(0.45, 0.5, 0.58),
  });

  y -= 28;

  const titleLines = wrapText(slide.title, 52).slice(0, 3);

  for (const line of titleLines) {
    page.drawText(line, {
      x: margin,
      y,
      size: 22,
      font: fonts.bold,
      color: rgb(0.07, 0.09, 0.15),
    });
    y -= 28;
  }

  if (slide.subtitle?.trim()) {
    y -= 4;
    for (const line of wrapText(slide.subtitle, 60).slice(0, 2)) {
      page.drawText(line, {
        x: margin,
        y,
        size: 12,
        font: fonts.regular,
        color: rgb(0.35, 0.4, 0.48),
      });
      y -= 18;
    }
  }

  y -= 12;

  if (slide.imageData) {
    const image = await embedSlideImage(pdf, slide.imageData);

    if (image) {
      const imageWidth = 220;
      const imageHeight = (image.height / image.width) * imageWidth;

      page.drawImage(image, {
        x: PAGE_WIDTH - margin - imageWidth,
        y: Math.max(margin + 80, y - imageHeight),
        width: imageWidth,
        height: imageHeight,
      });
    }
  }

  const bulletX = margin + 8;
  const maxBullets = slide.type === "kpi" && slide.kpiCards?.length ? 0 : 6;

  for (const bullet of slide.bullets.slice(0, maxBullets)) {
    for (const line of wrapText(bullet, 58).slice(0, 2)) {
      page.drawText(`• ${line}`, {
        x: bulletX,
        y,
        size: 13,
        font: fonts.regular,
        color: rgb(0.15, 0.18, 0.24),
      });
      y -= 20;
    }
  }

  if (slide.kpiCards?.length) {
    let kpiX = margin;
    const cardWidth = 150;

    for (const card of slide.kpiCards.slice(0, 4)) {
      page.drawRectangle({
        x: kpiX,
        y: y - 56,
        width: cardWidth,
        height: 64,
        borderColor: rgb(0.82, 0.86, 0.9),
        borderWidth: 1,
        color: rgb(0.97, 0.98, 0.99),
      });
      page.drawText(card.value.slice(0, 12), {
        x: kpiX + 10,
        y: y - 22,
        size: 16,
        font: fonts.bold,
        color: rgb(0.05, 0.11, 0.2),
      });
      page.drawText(card.label.slice(0, 18), {
        x: kpiX + 10,
        y: y - 42,
        size: 10,
        font: fonts.regular,
        color: rgb(0.4, 0.45, 0.52),
      });
      kpiX += cardWidth + 12;
    }

    y -= 80;
  }

  if (slide.chart?.labels.length) {
    page.drawText(
      `[차트] ${slide.chart.chartType}: ${slide.chart.labels.slice(0, 4).join(", ")}`,
      {
        x: margin,
        y: Math.max(margin, y),
        size: 11,
        font: fonts.regular,
        color: rgb(0.3, 0.35, 0.42),
      },
    );
  }

  if (options.includeNotes && slide.notes.trim()) {
    page.drawText("발표자 노트", {
      x: margin,
      y: margin + 36,
      size: 9,
      font: fonts.bold,
      color: rgb(0.5, 0.55, 0.62),
    });

    let noteY = margin + 22;

    for (const line of wrapText(slide.notes, 90).slice(0, 3)) {
      page.drawText(line, {
        x: margin,
        y: noteY,
        size: 9,
        font: fonts.regular,
        color: rgb(0.45, 0.5, 0.58),
      });
      noteY -= 12;
    }
  }

  page.drawText(options.deckTitle, {
    x: PAGE_WIDTH - margin - 120,
    y: margin,
    size: 8,
    font: fonts.regular,
    color: rgb(0.6, 0.64, 0.7),
  });
}

export async function generatePdfBuffer(request: ExportPptxRequest) {
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  for (const slide of request.slides) {
    await drawSlidePage(pdf, slide, { bold, regular }, {
      includeNotes: request.includeNotes ?? false,
      deckTitle: request.title || "SlideForge",
      deckRenderMode: request.deckRenderMode,
    });
  }

  const bytes = await pdf.save();

  return Buffer.from(bytes);
}

export function getDefaultPdfFileName(title: string) {
  const base = title.trim().replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, "_") || "SlideForge";

  return `${base}.pdf`;
}
