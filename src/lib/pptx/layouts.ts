import type PptxGenJS from "pptxgenjs";

import type { ExportSlideSize, GeneratedSlide, DeckRenderMode } from "@/types";

import type { PptThemeDefinition } from "./themes";

type Slide = ReturnType<PptxGenJS["addSlide"]>;

export interface SlideSizePreset {
  id: ExportSlideSize;
  layout: "LAYOUT_WIDE" | "LAYOUT_4x3";
  width: number;
  height: number;
}

interface RenderSlideOptions {
  slide: Slide;
  data: GeneratedSlide;
  theme: PptThemeDefinition;
  fontFace: string;
  size: SlideSizePreset;
  pptx: PptxGenJS;
  deckRenderMode?: DeckRenderMode;
}

interface BulletListOptions {
  slide: Slide;
  bullets: string[];
  x: number;
  y: number;
  width: number;
  fontFace: string;
  fontSize: number;
  lineHeight: number;
  markerSize: number;
  markerColor: string;
  textColor: string;
}

const pageNumberStyles = {
  fontSize: 10,
  margin: 0,
} as const;

export const slideSizePresets: Record<ExportSlideSize, SlideSizePreset> = {
  wide: {
    id: "wide",
    layout: "LAYOUT_WIDE",
    width: 13.333,
    height: 7.5,
  },
  standard: {
    id: "standard",
    layout: "LAYOUT_4x3",
    width: 10,
    height: 7.5,
  },
};

function getSectionNumber(slideNumber: number) {
  return `SECTION ${String(slideNumber).padStart(2, "0")}`;
}

function getComparisonHeadings(slide: GeneratedSlide) {
  const subtitle = slide.subtitle?.trim();

  if (subtitle) {
    const candidates = subtitle
      .split(/\s(?:vs\.?|VS\.?|대|\/|\|)\s/)
      .map((part) => part.trim())
      .filter(Boolean);

    if (candidates.length >= 2) {
      return [candidates[0], candidates[1]] as const;
    }
  }

  return ["Before", "After"] as const;
}

function splitBullets(bullets: string[]) {
  const midpoint = Math.ceil(bullets.length / 2);
  return [bullets.slice(0, midpoint), bullets.slice(midpoint)];
}

function splitBulletLeadDetail(bullet: string) {
  const text = bullet.trim();
  const match = text.match(/^(.{2,26}?)(?:\s*[:：]\s*|\s+[—–-]\s+)(.+)$/u);

  if (!match) {
    return { lead: "", detail: text };
  }

  return {
    lead: match[1].trim(),
    detail: match[2].trim(),
  };
}

function getCardGridShape(itemCount: number) {
  if (itemCount <= 3) {
    return { columns: itemCount, rows: 1 };
  }

  if (itemCount <= 4) {
    return { columns: 2, rows: 2 };
  }

  return { columns: 3, rows: Math.ceil(itemCount / 3) };
}

function drawFooterLabel(slide: Slide, theme: PptThemeDefinition, fontFace: string, size: SlideSizePreset) {
  slide.addText("SlideForge", {
    x: 0.7,
    y: size.height - 0.42,
    w: 1.25,
    h: 0.16,
    margin: 0,
    fontFace,
    fontSize: 8,
    color: theme.footer,
    bold: true,
  });

  slide.slideNumber = {
    x: size.width - 0.95,
    y: size.height - 0.42,
    w: 0.42,
    h: 0.18,
    align: "right",
    color: theme.footer,
    fontFace,
    ...pageNumberStyles,
  };
}

function addPanel(slide: Slide, theme: PptThemeDefinition, x: number, y: number, w: number, h: number, transparency = 6) {
  slide.addShape("roundRect", {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: {
      color: theme.panel,
      transparency,
    },
    line: {
      color: theme.border,
      width: 1,
    },
  });
}

function addBulletList({
  slide,
  bullets,
  x,
  y,
  width,
  fontFace,
  fontSize,
  lineHeight,
  markerSize,
  markerColor,
  textColor,
}: BulletListOptions) {
  bullets.forEach((bullet, index) => {
    const rowY = y + index * lineHeight;

    slide.addShape("ellipse", {
      x,
      y: rowY + 0.15,
      w: markerSize,
      h: markerSize,
      fill: { color: markerColor },
      line: { color: markerColor, transparency: 100 },
    });

    slide.addText(bullet, {
      x: x + markerSize + 0.14,
      y: rowY,
      w: width - markerSize - 0.14,
      h: lineHeight + 0.1,
      fontFace,
      fontSize,
      color: textColor,
      margin: 0,
      fit: "shrink",
      valign: "top",
    });
  });
}

function drawVariantBackdrop(slide: Slide, theme: PptThemeDefinition, size: SlideSizePreset) {
  slide.background = { color: theme.background };

  switch (theme.styleVariant) {
    case "focus":
      slide.addShape("rect", {
        x: 0,
        y: 0,
        w: 0.42,
        h: size.height,
        fill: { color: theme.accent, transparency: 0 },
        line: { color: theme.accent, transparency: 100 },
      });
      slide.addShape("ellipse", {
        x: size.width - 2.9,
        y: size.height - 2.35,
        w: 2.3,
        h: 2.3,
        fill: { color: theme.accent, transparency: 76 },
        line: { color: theme.accent, transparency: 100 },
      });
      slide.addShape("roundRect", {
        x: size.width - 2.75,
        y: 0.42,
        w: 1.9,
        h: 0.46,
        rectRadius: 0.08,
        fill: { color: theme.panel, transparency: 2 },
        line: { color: theme.border, width: 0.8 },
      });
      break;
    case "editorial":
      slide.addShape("rect", {
        x: 0.86,
        y: 0,
        w: 0.03,
        h: size.height,
        fill: { color: theme.accent },
        line: { color: theme.accent, transparency: 100 },
      });
      slide.addShape("roundRect", {
        x: size.width - 2.65,
        y: 0.54,
        w: 1.9,
        h: 0.65,
        rectRadius: 0.08,
        fill: { color: theme.backgroundAlt, transparency: 0 },
        line: { color: theme.border, width: 0.8 },
      });
      break;
    case "stack":
      slide.addShape("rect", {
        x: 0,
        y: 0,
        w: size.width,
        h: size.height,
        fill: { color: theme.backgroundAlt, transparency: 48 },
        line: { color: theme.backgroundAlt, transparency: 100 },
      });
      slide.addShape("roundRect", {
        x: size.width - 3.15,
        y: 0.58,
        w: 2.3,
        h: 1.1,
        rectRadius: 0.08,
        fill: { color: "FFFFFF", transparency: 84 },
        line: { color: theme.border, width: 0.8 },
      });
      slide.addShape("roundRect", {
        x: 0.78,
        y: size.height - 1.45,
        w: 2.2,
        h: 0.78,
        rectRadius: 0.08,
        fill: { color: "FFFFFF", transparency: 86 },
        line: { color: theme.border, width: 0.8 },
      });
      break;
    case "organic":
      slide.addShape("ellipse", {
        x: size.width - 2.45,
        y: 0.45,
        w: 1.8,
        h: 1.8,
        fill: { color: theme.accent, transparency: 74 },
        line: { color: theme.accent, transparency: 100 },
      });
      slide.addShape("ellipse", {
        x: 0.55,
        y: size.height - 1.28,
        w: 2.2,
        h: 0.9,
        fill: { color: theme.accent, transparency: 84 },
        line: { color: theme.accent, transparency: 100 },
      });
      break;
    case "executive":
      slide.addShape("rect", {
        x: 0,
        y: 0,
        w: size.width,
        h: 0.56,
        fill: { color: theme.accent, transparency: 0 },
        line: { color: theme.accent, transparency: 100 },
      });
      [0, 1, 2].forEach((index) => {
        slide.addShape("roundRect", {
          x: size.width - 2.85 + index * 0.64,
          y: size.height - 0.95,
          w: 0.5,
          h: 0.34,
          rectRadius: 0.06,
          fill: { color: theme.panel, transparency: 0 },
          line: { color: theme.border, width: 0.8 },
        });
      });
      break;
    case "playful":
    default:
      slide.addShape("roundRect", {
        x: size.width - 2.55,
        y: 0.55,
        w: 1.55,
        h: 1.05,
        rotate: 8,
        rectRadius: 0.08,
        fill: { color: theme.accent, transparency: 68 },
        line: { color: theme.accent, transparency: 100 },
      });
      slide.addShape("roundRect", {
        x: 0.72,
        y: size.height - 1.12,
        w: 2.25,
        h: 0.44,
        rotate: -3,
        rectRadius: 0.08,
        fill: { color: theme.panel, transparency: 0 },
        line: { color: theme.border, width: 0.8 },
      });
      break;
  }

  slide.addShape("ellipse", {
    x: size.width - 1.28,
    y: 0.54,
    w: 0.18,
    h: 0.18,
    fill: { color: theme.accentAlt },
    line: { color: theme.accentAlt, transparency: 100 },
  });

  slide.addShape("line", {
    x: 0.72,
    y: size.height - 0.48,
    w: size.width - 1.44,
    h: 0,
    line: {
      color: theme.border,
      transparency: 24,
      width: 1,
    },
  });
}

function drawTitleSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  const visualX = size.width * 0.64;
  const visualW = size.width - visualX - 0.72;

  if (data.imageData) {
    slide.addImage({
      data: data.imageData,
      x: 0,
      y: 0,
      w: size.width,
      h: size.height,
      sizing: { type: "cover", w: size.width, h: size.height },
    });

    slide.addShape("rect", {
      x: 0,
      y: 0,
      w: size.width,
      h: size.height,
      fill: { color: "0B1B33", transparency: 45 },
      line: { color: "0B1B33", transparency: 100 },
    });
  } else {
    drawVariantBackdrop(slide, theme, size);
  }

  drawFooterLabel(slide, theme, fontFace, size);

  slide.addShape("roundRect", {
    x: 0.86,
    y: 1.52,
    w: 0.92,
    h: 0.08,
    rectRadius: 0.08,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });

  const titleColor = data.imageData ? "FFFFFF" : theme.text;

  slide.addText(data.title, {
    x: 0.86,
    y: 2.02,
    w: data.imageData ? size.width - 1.72 : size.width * 0.55,
    h: 1.5,
    align: "left",
    bold: true,
    color: titleColor,
    fontFace,
    fontSize: 40,
    fit: "shrink",
    margin: 0,
    valign: "middle",
  });

  slide.addText(data.subtitle || "", {
    x: 0.86,
    y: 3.72,
    w: data.imageData ? size.width - 2.2 : size.width * 0.52,
    h: 0.82,
    align: "left",
    color: titleColor,
    transparency: data.imageData ? 10 : 30,
    fontFace,
    fontSize: 17,
    fit: "shrink",
    margin: 0,
    valign: "middle",
  });

  if (!data.imageData) {
    slide.addShape("roundRect", {
      x: visualX + 0.14,
      y: 1.64,
      w: visualW - 0.12,
      h: 3.92,
      rotate: 4,
      rectRadius: 0.08,
      fill: { color: theme.backgroundAlt, transparency: 20 },
      line: { color: theme.border, width: 0.8 },
    });
    slide.addShape("roundRect", {
      x: visualX,
      y: 1.48,
      w: visualW - 0.12,
      h: 3.92,
      rotate: -3,
      rectRadius: 0.08,
      fill: { color: theme.panel, transparency: 0 },
      line: { color: theme.border, width: 1 },
    });
    [0.52, 0.96, 1.34, 0.78].forEach((height, index) => {
      const barW = Math.max((visualW - 1.0) / 5, 0.24);
      slide.addShape("roundRect", {
        x: visualX + 0.42 + index * (barW + 0.16),
        y: 4.82 - height,
        w: barW,
        h: height,
        rectRadius: 0.04,
        fill: { color: index === 2 ? theme.accent : theme.accentAlt, transparency: index === 2 ? 0 : 36 },
        line: { color: theme.border, transparency: 100 },
      });
    });
    slide.addShape("roundRect", {
      x: visualX + visualW * 0.48,
      y: 4.96,
      w: visualW * 0.5,
      h: 0.72,
      rectRadius: 0.08,
      fill: { color: theme.accent },
      line: { color: theme.accent, transparency: 100 },
    });
  }
}

function drawContentSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  const bullets = data.bullets.slice(0, 8);
  const bulletCount = Math.max(bullets.length, 1);
  const { columns, rows } = getCardGridShape(bulletCount);
  const gridTop = data.subtitle?.trim() ? 1.92 : 1.72;
  const gap = 0.22;
  const cardW = (size.width - 1.72 - gap * (columns - 1)) / columns;
  const cardH = (size.height - gridTop - 0.72 - gap * (rows - 1)) / rows;
  const titleFontSize = rows >= 3 ? 12 : columns >= 3 ? 12.6 : 14;
  const bodyFontSize = rows >= 3 ? 11.4 : columns >= 3 ? 12.4 : 14.2;

  drawVariantBackdrop(slide, theme, size);
  drawFooterLabel(slide, theme, fontFace, size);

  slide.addText(data.title, {
    x: 0.86,
    y: 0.82,
    w: size.width - 1.72,
    h: 0.52,
    fontFace,
    fontSize: 28,
    bold: true,
    color: theme.text,
    margin: 0,
    fit: "shrink",
  });

  slide.addShape("rect", {
    x: 0.86,
    y: 1.38,
    w: 1.6,
    h: 0.06,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });

  if (data.subtitle?.trim()) {
    slide.addText(data.subtitle, {
      x: 0.86,
      y: 1.56,
      w: size.width - 1.72,
      h: 0.28,
      fontFace,
      fontSize: 12,
      color: theme.muted,
      margin: 0,
      fit: "shrink",
    });
  }

  if (bullets.length === 0) {
    addPanel(slide, theme, 0.86, gridTop, size.width - 1.72, size.height - gridTop - 0.72, 2);
    slide.addText("핵심 메시지를 입력해 주세요.", {
      x: 1.08,
      y: gridTop + 0.28,
      w: size.width - 2.2,
      h: 0.4,
      fontFace,
      fontSize: 15,
      color: theme.muted,
      margin: 0,
      fit: "shrink",
    });
    return;
  }

  bullets.forEach((bullet, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = 0.86 + col * (cardW + gap);
    const y = gridTop + row * (cardH + gap);
    const parts = splitBulletLeadDetail(bullet);
    const badgeColor = index % 2 ? theme.accentAlt : theme.accent;

    addPanel(slide, theme, x, y, cardW, cardH, 2);

    slide.addShape("rect", {
      x,
      y,
      w: cardW,
      h: 0.05,
      fill: { color: badgeColor },
      line: { color: badgeColor, transparency: 100 },
    });

    slide.addShape("ellipse", {
      x: x + 0.2,
      y: y + 0.2,
      w: 0.32,
      h: 0.32,
      fill: { color: badgeColor },
      line: { color: badgeColor, transparency: 100 },
    });

    slide.addText(String(index + 1), {
      x: x + 0.2,
      y: y + 0.105,
      w: 0.32,
      h: 0.18,
      align: "center",
      fontFace,
      fontSize: 9.5,
      bold: true,
      color: theme.markerText,
      margin: 0,
      valign: "middle",
    });

    if (parts.lead) {
      slide.addText(parts.lead, {
        x: x + 0.62,
        y: y + 0.19,
        w: cardW - 0.82,
        h: 0.32,
        fontFace,
        fontSize: titleFontSize,
        bold: true,
        color: theme.text,
        margin: 0,
        fit: "shrink",
      });
      slide.addText(parts.detail, {
        x: x + 0.2,
        y: y + 0.64,
        w: cardW - 0.4,
        h: cardH - 0.82,
        fontFace,
        fontSize: bodyFontSize,
        color: theme.muted,
        margin: 0,
        fit: "shrink",
        valign: "top",
      });
      return;
    }

    slide.addText(bullet, {
      x: x + 0.62,
      y: y + 0.16,
      w: cardW - 0.82,
      h: cardH - 0.32,
      fontFace,
      fontSize: bodyFontSize + 1,
      color: theme.text,
      margin: 0,
      fit: "shrink",
      valign: "middle",
    });
  });
}

function drawSectionSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  slide.background = { color: theme.sectionBackground };

  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: size.width,
    h: size.height,
    fill: { color: theme.backgroundAlt, transparency: 76 },
    line: { color: theme.backgroundAlt, transparency: 100 },
  });

  slide.addText(getSectionNumber(data.slideNumber), {
    x: 0,
    y: 1.45,
    w: size.width,
    h: 0.3,
    align: "center",
    fontFace,
    fontSize: 14,
    bold: true,
    color: theme.sectionText,
    transparency: 14,
    margin: 0,
  });

  slide.addText(data.title, {
    x: 1.1,
    y: 2.36,
    w: size.width - 2.2,
    h: 1.08,
    align: "center",
    fontFace,
    fontSize: 34,
    bold: true,
    color: theme.sectionText,
    margin: 0,
    fit: "shrink",
    valign: "middle",
  });

  if (data.subtitle?.trim()) {
    slide.addText(data.subtitle, {
      x: 1.45,
      y: 3.56,
      w: size.width - 2.9,
      h: 0.5,
      align: "center",
      fontFace,
      fontSize: 16,
      color: theme.sectionText,
      transparency: 28,
      margin: 0,
      fit: "shrink",
    });
  }

  drawFooterLabel(slide, { ...theme, footer: theme.sectionText }, fontFace, size);
}

function drawComparisonSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  const [leftBullets, rightBullets] = splitBullets(data.bullets);
  const [leftHeading, rightHeading] = getComparisonHeadings(data);
  const columnWidth = (size.width - 2.34) / 2;
  const bulletFontSize = data.bullets.length >= 8 ? 13.5 : 14.5;
  const bulletLineHeight = data.bullets.length >= 8 ? 0.38 : 0.44;

  drawVariantBackdrop(slide, theme, size);
  drawFooterLabel(slide, theme, fontFace, size);

  slide.addText(data.title, {
    x: 0.86,
    y: 0.82,
    w: size.width - 1.72,
    h: 0.42,
    fontFace,
    fontSize: 28,
    bold: true,
    color: theme.text,
    margin: 0,
    fit: "shrink",
  });

  if (data.subtitle?.trim()) {
    slide.addText(data.subtitle, {
      x: 0.86,
      y: 1.3,
      w: size.width - 1.72,
      h: 0.26,
      fontFace,
      fontSize: 12,
      color: theme.muted,
      margin: 0,
      fit: "shrink",
    });
  }

  addPanel(slide, theme, 0.76, 1.78, columnWidth, 4.66, 2);
  addPanel(slide, theme, 0.76 + columnWidth + 0.82, 1.78, columnWidth, 4.66, 2);

  slide.addShape("line", {
    x: size.width / 2,
    y: 1.98,
    w: 0,
    h: 4.18,
    line: { color: theme.border, width: 1.1 },
  });

  slide.addText(leftHeading, {
    x: 0.98,
    y: 2.02,
    w: columnWidth - 0.44,
    h: 0.28,
    fontFace,
    fontSize: 15.5,
    bold: true,
    color: theme.text,
    margin: 0,
  });

  slide.addText(rightHeading, {
    x: 0.98 + columnWidth + 0.82,
    y: 2.02,
    w: columnWidth - 0.44,
    h: 0.28,
    fontFace,
    fontSize: 15.5,
    bold: true,
    color: theme.text,
    margin: 0,
  });

  addBulletList({
    slide,
    bullets: leftBullets,
    x: 1.04,
    y: 2.46,
    width: columnWidth - 0.56,
    fontFace,
    fontSize: bulletFontSize,
    lineHeight: bulletLineHeight,
    markerSize: 0.1,
    markerColor: theme.accent,
    textColor: theme.text,
  });

  addBulletList({
    slide,
    bullets: rightBullets,
    x: 1.04 + columnWidth + 0.82,
    y: 2.46,
    width: columnWidth - 0.56,
    fontFace,
    fontSize: bulletFontSize,
    lineHeight: bulletLineHeight,
    markerSize: 0.1,
    markerColor: theme.accent,
    textColor: theme.text,
  });
}

function drawSummarySlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  const heading = data.title.trim() || "정리";
  const summaryLabel = data.subtitle?.trim() || "감사합니다.";
  const maxRows = Math.min(data.bullets.length, 4);

  drawVariantBackdrop(slide, theme, size);
  drawFooterLabel(slide, theme, fontFace, size);

  slide.addText(heading, {
    x: 0.86,
    y: 0.82,
    w: size.width - 1.72,
    h: 0.42,
    fontFace,
    fontSize: 28,
    bold: true,
    color: theme.text,
    margin: 0,
    fit: "shrink",
  });

  slide.addShape("rect", {
    x: 0.86,
    y: 1.35,
    w: 1.18,
    h: 0.06,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });

  data.bullets.slice(0, maxRows).forEach((bullet, index) => {
    const rowY = 1.88 + index * 0.82;

    slide.addShape("roundRect", {
      x: 0.92,
      y: rowY,
      w: size.width - 1.84,
      h: 0.62,
      rectRadius: 0.06,
      fill: { color: theme.panel, transparency: 0 },
      line: { color: theme.border, width: 0.8 },
    });

    slide.addShape("ellipse", {
      x: 1.1,
      y: rowY + 0.14,
      w: 0.32,
      h: 0.32,
      fill: { color: theme.accent },
      line: { color: theme.accent, transparency: 100 },
    });

    slide.addText(String(index + 1), {
      x: 1.1,
      y: rowY + 0.03,
      w: 0.32,
      h: 0.18,
      align: "center",
      fontFace,
      fontSize: 10.5,
      bold: true,
      color: theme.markerText,
      margin: 0,
      valign: "middle",
    });

    slide.addText(bullet, {
      x: 1.58,
      y: rowY + 0.12,
      w: size.width - 2.45,
      h: 0.28,
      fontFace,
      fontSize: 15.5,
      color: theme.text,
      margin: 0,
      fit: "shrink",
    });
  });

  addPanel(slide, theme, 0.92, size.height - 1.28, size.width - 1.84, 0.66, 2);
  slide.addText(summaryLabel, {
    x: 1.16,
    y: size.height - 1.03,
    w: size.width - 2.32,
    h: 0.2,
    fontFace,
    fontSize: 14,
    bold: true,
    color: theme.text,
    margin: 0,
    fit: "shrink",
    align: "center",
  });
}

function drawSlideHeader(
  slide: Slide,
  data: GeneratedSlide,
  theme: PptThemeDefinition,
  fontFace: string,
  size: SlideSizePreset,
) {
  slide.addText(data.title, {
    x: 0.86,
    y: 0.82,
    w: size.width - 1.72,
    h: 0.52,
    fontFace,
    fontSize: 28,
    bold: true,
    color: theme.text,
    margin: 0,
    fit: "shrink",
  });

  slide.addShape("rect", {
    x: 0.86,
    y: 1.38,
    w: 1.6,
    h: 0.06,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });

  if (data.subtitle?.trim()) {
    slide.addText(data.subtitle, {
      x: 0.86,
      y: 1.56,
      w: size.width - 1.72,
      h: 0.28,
      fontFace,
      fontSize: 12,
      color: theme.muted,
      margin: 0,
      fit: "shrink",
    });
  }
}

function drawImageContentSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  const textWidth = data.imageData ? size.width * 0.46 : size.width - 1.72;
  const imageX = size.width * 0.52;
  const imageW = size.width - imageX - 0.7;

  drawVariantBackdrop(slide, theme, size);
  drawFooterLabel(slide, theme, fontFace, size);
  drawSlideHeader(slide, data, theme, fontFace, size);

  const bulletCount = Math.max(data.bullets.length, 1);
  const bulletFontSize = bulletCount >= 4 ? 14 : 15.5;
  const panelY = data.subtitle?.trim() ? 1.98 : 1.78;

  addPanel(slide, theme, 0.86, panelY, textWidth, size.height - panelY - 0.7, 2);

  addBulletList({
    slide,
    bullets: data.bullets,
    x: 1.08,
    y: panelY + 0.3,
    width: textWidth - 0.44,
    fontFace,
    fontSize: bulletFontSize,
    lineHeight: 0.82,
    markerSize: 0.11,
    markerColor: theme.accent,
    textColor: theme.text,
  });

  if (data.imageData) {
    slide.addShape("roundRect", {
      x: imageX,
      y: 1.55,
      w: imageW,
      h: size.height - 2.35,
      rectRadius: 0.08,
      fill: { color: theme.panel },
      line: { color: theme.border, width: 0.8 },
    });

    slide.addImage({
      data: data.imageData,
      x: imageX + 0.08,
      y: 1.63,
      w: imageW - 0.16,
      h: size.height - 2.51,
      sizing: { type: "cover", w: imageW - 0.16, h: size.height - 2.51 },
    });
  }
}

function mapChartType(pptx: PptxGenJS, chartType: string) {
  switch (chartType) {
    case "line":
      return pptx.ChartType.line;
    case "pie":
      return pptx.ChartType.pie;
    case "doughnut":
      return pptx.ChartType.doughnut;
    case "bar":
    default:
      return pptx.ChartType.bar;
  }
}

function drawChartSlide({ slide, data, theme, fontFace, size, pptx }: RenderSlideOptions) {
  drawVariantBackdrop(slide, theme, size);
  drawFooterLabel(slide, theme, fontFace, size);
  drawSlideHeader(slide, data, theme, fontFace, size);

  if (data.chart && data.chart.labels.length > 0) {
    slide.addChart(
      mapChartType(pptx, data.chart.chartType),
      [
        {
          name: data.title,
          labels: data.chart.labels,
          values: data.chart.values,
        },
      ],
      {
        x: 0.9,
        y: 2.0,
        w: size.width - 1.8,
        h: size.height - 2.8,
        showLegend: true,
        legendPos: "b",
        showTitle: false,
        chartColors: [theme.accent, theme.backgroundAlt, theme.muted],
        valAxisLabelColor: theme.muted,
        catAxisLabelColor: theme.muted,
      },
    );
  } else if (data.bullets.length > 0) {
    addPanel(slide, theme, 0.86, 1.9, size.width - 1.72, size.height - 2.6, 2);
    addBulletList({
      slide,
      bullets: data.bullets,
      x: 1.08,
      y: 2.2,
      width: size.width - 2.2,
      fontFace,
      fontSize: 15,
      lineHeight: 0.9,
      markerSize: 0.12,
      markerColor: theme.accent,
      textColor: theme.text,
    });
  }
}

function drawKpiSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  const cards = data.kpiCards ?? [];
  const count = Math.max(cards.length, 1);
  const columns = count <= 3 ? count : count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / columns);
  const gap = 0.28;
  const panelW = (size.width - 1.72 - gap * (columns - 1)) / columns;
  const panelH = (size.height - 2.5 - gap * (rows - 1)) / rows;

  drawVariantBackdrop(slide, theme, size);
  drawFooterLabel(slide, theme, fontFace, size);
  drawSlideHeader(slide, data, theme, fontFace, size);

  cards.forEach((card, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = 0.86 + col * (panelW + gap);
    const y = 1.95 + row * (panelH + gap);

    addPanel(slide, theme, x, y, panelW, panelH, 2);

    slide.addText(card.value, {
      x: x + 0.2,
      y: y + 0.22,
      w: panelW - 0.4,
      h: 0.55,
      fontFace,
      fontSize: 28,
      bold: true,
      color: theme.accent,
      margin: 0,
      fit: "shrink",
    });

    slide.addText(card.label, {
      x: x + 0.2,
      y: y + 0.82,
      w: panelW - 0.4,
      h: 0.3,
      fontFace,
      fontSize: 14,
      bold: true,
      color: theme.text,
      margin: 0,
      fit: "shrink",
    });

    if (card.description?.trim()) {
      slide.addText(card.description, {
        x: x + 0.2,
        y: y + 1.18,
        w: panelW - 0.4,
        h: panelH - 1.35,
        fontFace,
        fontSize: 11,
        color: theme.muted,
        margin: 0,
        fit: "shrink",
      });
    }
  });
}

function drawImageBackground({ slide, data, size }: RenderSlideOptions) {
  if (!data.imageData) {
    return;
  }

  slide.addImage({
    data: data.imageData,
    x: 0,
    y: 0,
    w: size.width,
    h: size.height,
    sizing: { type: "cover", w: size.width, h: size.height },
  });

  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: size.width,
    h: size.height,
    fill: { color: "FFFFFF", transparency: 35 },
    line: { color: "FFFFFF", transparency: 100 },
  });
}

function drawImageDeckSlide({ slide, data, size }: RenderSlideOptions) {
  if (data.imageData) {
    slide.addImage({
      data: data.imageData,
      x: 0,
      y: 0,
      w: size.width,
      h: size.height,
      sizing: { type: "cover", w: size.width, h: size.height },
    });
    return;
  }

  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: size.width,
    h: size.height,
    fill: { color: "0F172A" },
    line: { color: "0F172A", transparency: 100 },
  });

  slide.addText("이미지 생성 실패 — 재생성 버튼을 눌러 주세요", {
    x: 0.75,
    y: size.height / 2 - 0.3,
    w: size.width - 1.5,
    h: 0.6,
    color: "94A3B8",
    fontFace: "Arial",
    fontSize: 16,
    align: "center",
    margin: 0,
  });
}

export function renderSlideLayout(options: RenderSlideOptions) {
  if (options.deckRenderMode === "image-deck" && options.data.imageData && !options.data.textOverlayMode) {
    drawImageDeckSlide(options);
    return;
  }

  if (options.data.textOverlayMode && options.data.imageData) {
    drawImageBackground(options);
  }

  switch (options.data.type) {
    case "title":
      drawTitleSlide(options);
      return;
    case "section":
      drawSectionSlide(options);
      return;
    case "comparison":
      drawComparisonSlide(options);
      return;
    case "summary":
      drawSummarySlide(options);
      return;
    case "image_content":
      drawImageContentSlide(options);
      return;
    case "chart":
      drawChartSlide(options);
      return;
    case "kpi":
      drawKpiSlide(options);
      return;
    case "content":
    default:
      drawContentSlide(options);
  }
}
