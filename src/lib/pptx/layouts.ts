import type PptxGenJS from "pptxgenjs";

import type { ExportSlideSize, GeneratedSlide } from "@/types";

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

  return ["愿??A", "愿??B"] as const;
}

function splitBullets(bullets: string[]) {
  const midpoint = Math.ceil(bullets.length / 2);
  return [bullets.slice(0, midpoint), bullets.slice(midpoint)];
}

function drawFooterLabel(slide: Slide, theme: PptThemeDefinition, fontFace: string, size: SlideSizePreset) {
  slide.addText("HRKIM PPT", {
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
  drawVariantBackdrop(slide, theme, size);
  drawFooterLabel(slide, theme, fontFace, size);

  slide.addShape("roundRect", {
    x: size.width * 0.34,
    y: 1.18,
    w: size.width * 0.32,
    h: 0.14,
    rectRadius: 0.08,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });

  slide.addText(data.title, {
    x: 1.05,
    y: 2.0,
    w: size.width - 2.1,
    h: 1.22,
    align: "center",
    bold: true,
    color: theme.text,
    fontFace,
    fontSize: 44,
    fit: "shrink",
    margin: 0,
    valign: "middle",
  });

  slide.addText(data.subtitle || "", {
    x: 1.45,
    y: 3.42,
    w: size.width - 2.9,
    h: 0.72,
    align: "center",
    color: theme.text,
    transparency: 30,
    fontFace,
    fontSize: 20,
    fit: "shrink",
    margin: 0,
    valign: "middle",
  });
}

function drawContentSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  const bulletCount = Math.max(data.bullets.length, 1);
  const bulletFontSize = bulletCount >= 4 ? 15.5 : 17;
  const bulletLineHeight = bulletCount >= 4 ? 0.8 : 0.94;
  const panelY = data.subtitle?.trim() ? 1.98 : 1.78;
  const panelHeight = Math.min(size.height - 2.25, 1.05 + bulletCount * bulletLineHeight);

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

  addPanel(slide, theme, 0.86, panelY, size.width - 1.72, panelHeight, 2);

  addBulletList({
    slide,
    bullets: data.bullets,
    x: 1.08,
    y: panelY + 0.3,
    width: size.width - 2.2,
    fontFace,
    fontSize: bulletFontSize,
    lineHeight: bulletLineHeight,
    markerSize: 0.12,
    markerColor: theme.accent,
    textColor: theme.text,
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

export function renderSlideLayout(options: RenderSlideOptions) {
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
    case "content":
    default:
      drawContentSlide(options);
  }
}


