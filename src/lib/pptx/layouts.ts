import type PptxGenJS from "pptxgenjs";

import { readDataUrl } from "@/lib/image-size";
import {
  getComparisonHeadings,
  getGridShape,
  splitBalanced,
  splitBulletText,
} from "@/lib/slide-design-quality";
import { fitFontSize, LINE_HEIGHT, measureText, textHeight } from "@/lib/text-fit";
import { getChartPalette } from "@/lib/theme-tokens";
import type { ExportSlideSize, GeneratedSlide, DeckRenderMode } from "@/types";

import type { PptThemeDefinition } from "./themes";

type PptxSlide = ReturnType<PptxGenJS["addSlide"]>;

/** 배치 코드가 쓰는 그리기 기능. PPTX 슬라이드와 PDF 화판(src/lib/pdf/canvas.ts)이 똑같이 갖추고 있다. */
export interface SlideCanvas {
  background: PptxSlide["background"];
  slideNumber?: PptxSlide["slideNumber"];
  addText(text: string, options: Parameters<PptxSlide["addText"]>[1]): unknown;
  addShape(kind: "rect" | "roundRect" | "ellipse" | "line", options: Parameters<PptxSlide["addShape"]>[1]): unknown;
  addImage(options: Parameters<PptxSlide["addImage"]>[0]): unknown;
  addChart(
    kind: "bar" | "line" | "pie" | "doughnut",
    data: Array<{ name: string; labels: string[]; values: number[]; unit?: string }>,
    options: Parameters<PptxSlide["addChart"]>[2],
  ): unknown;
}

type Slide = SlideCanvas;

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
  deckRenderMode?: DeckRenderMode;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface TextStyle {
  fontFace: string;
  size: number;
  color: string;
  bold?: boolean;
  align?: "left" | "center" | "right";
  valign?: "top" | "middle" | "bottom";
  transparency?: number;
}

interface BulletListOptions {
  slide: Slide;
  bullets: string[];
  box: Box;
  fontFace: string;
  fontSize: number;
  markerColor: string;
  textColor: string;
}

const POINTS = 72;

/** 정한 크기와 줄 간격 그대로 글을 놓는다. 크기는 부르는 쪽에서 칸에 맞춰 계산해 온다. */
function putText(slide: Slide, text: string, box: Box, style: TextStyle) {
  if (!text.trim()) {
    return;
  }

  slide.addText(text, {
    ...box,
    margin: 0,
    fontFace: style.fontFace,
    fontSize: style.size,
    lineSpacing: Math.round(style.size * LINE_HEIGHT * 10) / 10,
    color: style.color,
    bold: style.bold ?? false,
    align: style.align ?? "left",
    valign: style.valign ?? "top",
    ...(style.transparency ? { transparency: style.transparency } : {}),
    lang: "ko-KR",
    fit: "shrink",
  });
}

function heightOf(text: string, size: number, width: number, bold = false) {
  return textHeight(text, size, width * POINTS, bold) / POINTS;
}

function fitBox(text: string, box: Pick<Box, "w" | "h">, max: number, min: number, bold = false, maxLines?: number) {
  return fitFontSize(text, { width: box.w * POINTS, height: box.h * POINTS, max, min, bold, maxLines });
}

/** 같은 역할의 글은 한 장 안에서 크기를 똑같이 맞춘다. */
function fitAll(texts: string[], box: Pick<Box, "w" | "h">, max: number, min: number, bold = false, maxLines?: number) {
  return Math.min(max, ...texts.filter(Boolean).map((text) => fitBox(text, box, max, min, bold, maxLines)));
}

/** 그림을 비율 그대로 칸에 채운다(남는 부분은 자른다). 읽을 수 없는 그림이면 놓지 않고 false. */
function putCoverImage(slide: Slide, dataUrl: string, box: Box) {
  const image = readDataUrl(dataUrl);

  if (!image) {
    return false;
  }

  slide.addImage({
    data: dataUrl,
    x: box.x,
    y: box.y,
    // pptxgenjs는 여기에 준 w, h를 원본 비율로 보고 자를 범위를 계산한다.
    w: image.info.width / 96,
    h: image.info.height / 96,
    sizing: { type: "cover", w: box.w, h: box.h },
  });
  return true;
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

const MARKER = 0.1;
const MARKER_GAP = 0.14;

function bulletGap(fontSize: number) {
  return (fontSize * 0.55) / POINTS;
}

function bulletsHeight(bullets: string[], fontSize: number, width: number) {
  const textWidth = width - MARKER - MARKER_GAP;
  return bullets.reduce((sum, bullet) => sum + heightOf(bullet, fontSize, textWidth), 0) +
    bulletGap(fontSize) * Math.max(bullets.length - 1, 0);
}

/** 목록 전체가 칸 높이에 들어가는 글자 크기 */
function fitBullets(bullets: string[], box: Pick<Box, "w" | "h">, max: number, min = 6) {
  for (let size = max; size > min; size -= 0.5) {
    if (bulletsHeight(bullets, size, box.w) <= box.h) return size;
  }

  return min;
}

/** 요점마다 실제 줄 수만큼 자리를 주며 위에서부터 놓는다. */
function addBulletList({ slide, bullets, box, fontFace, fontSize, markerColor, textColor }: BulletListOptions) {
  const textWidth = box.w - MARKER - MARKER_GAP;
  const firstLine = (fontSize * LINE_HEIGHT) / POINTS;
  let y = box.y;

  bullets.forEach((bullet) => {
    const height = heightOf(bullet, fontSize, textWidth);

    slide.addShape("ellipse", {
      x: box.x,
      y: y + (firstLine - MARKER) / 2,
      w: MARKER,
      h: MARKER,
      fill: { color: markerColor },
      line: { color: markerColor, transparency: 100 },
    });
    putText(slide, bullet, { x: box.x + MARKER + MARKER_GAP, y, w: textWidth, h: height }, { fontFace, size: fontSize, color: textColor });
    y += height + bulletGap(fontSize);
  });
}

/** 제목이 길어 오른쪽 위 장식 자리까지 가면 그 장식은 그리지 않는다. */
function titleReachesOrnament(data: GeneratedSlide, size: SlideSizePreset) {
  return data.type !== "title" && 0.86 + measureText(data.title, 28, true) / POINTS > size.width - 3.2;
}

function drawVariantBackdrop(slide: Slide, theme: PptThemeDefinition, size: SlideSizePreset, data: GeneratedSlide) {
  const showOrnament = !titleReachesOrnament(data, size);
  // 차트는 항목 이름이 맨 아래에 오므로, 그 자리에 놓이는 장식은 그리지 않는다.
  const showLowerShape = data.type !== "chart";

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
      if (showOrnament) {
        slide.addShape("roundRect", {
          x: size.width - 2.75,
          y: 0.42,
          w: 1.9,
          h: 0.46,
          rectRadius: 0.08,
          fill: { color: theme.panel, transparency: 2 },
          line: { color: theme.border, width: 0.8 },
        });
      }
      break;
    case "editorial":
      slide.addShape("rect", {
        x: 0.5,
        y: 0,
        w: 0.03,
        h: size.height,
        fill: { color: theme.accent },
        line: { color: theme.accent, transparency: 100 },
      });
      if (showOrnament) {
        slide.addShape("roundRect", {
          x: size.width - 2.65,
          y: 0.54,
          w: 1.9,
          h: 0.65,
          rectRadius: 0.08,
          fill: { color: theme.backgroundAlt, transparency: 0 },
          line: { color: theme.border, width: 0.8 },
        });
      }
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
      if (showOrnament) {
        slide.addShape("roundRect", {
          x: size.width - 3.15,
          y: 0.58,
          w: 2.3,
          h: 1.1,
          rectRadius: 0.08,
          fill: { color: "FFFFFF", transparency: 84 },
          line: { color: theme.border, width: 0.8 },
        });
      }
      if (showLowerShape) {
        slide.addShape("roundRect", {
          x: 0.78,
          y: size.height - 1.45,
          w: 2.2,
          h: 0.78,
          rectRadius: 0.08,
          fill: { color: "FFFFFF", transparency: 86 },
          line: { color: theme.border, width: 0.8 },
        });
      }
      break;
    case "organic":
      if (showOrnament) {
        slide.addShape("ellipse", {
          x: size.width - 2.45,
          y: 0.45,
          w: 1.8,
          h: 1.8,
          fill: { color: theme.accent, transparency: 74 },
          line: { color: theme.accent, transparency: 100 },
        });
      }
      if (showLowerShape) {
        slide.addShape("ellipse", {
          x: 0.55,
          y: size.height - 1.28,
          w: 2.2,
          h: 0.9,
          fill: { color: theme.accent, transparency: 84 },
          line: { color: theme.accent, transparency: 100 },
        });
      }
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
      (showLowerShape ? [0, 1, 2] : []).forEach((index) => {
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
      if (showOrnament) {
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
      }
      if (showLowerShape) {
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
      }
      break;
  }

  if (showOrnament) {
    slide.addShape("ellipse", {
      x: size.width - 1.28,
      y: 0.54,
      w: 0.18,
      h: 0.18,
      fill: { color: theme.accentAlt },
      line: { color: theme.accentAlt, transparency: 100 },
    });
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
  const visualX = size.width * 0.64;
  const visualW = size.width - visualX - 0.72;
  const hasImage = Boolean(
    data.imageData && putCoverImage(slide, data.imageData, { x: 0, y: 0, w: size.width, h: size.height }),
  );

  if (hasImage) {
    slide.addShape("rect", {
      x: 0,
      y: 0,
      w: size.width,
      h: size.height,
      fill: { color: "0B1B33", transparency: 45 },
      line: { color: "0B1B33", transparency: 100 },
    });
  } else {
    drawVariantBackdrop(slide, theme, size, data);
  }

  drawFooterLabel(slide, hasImage ? { ...theme, footer: "FFFFFF" } : theme, fontFace, size);

  slide.addShape("roundRect", {
    x: 0.86,
    y: 1.52,
    w: 0.92,
    h: 0.08,
    rectRadius: 0.08,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });

  const titleColor = hasImage ? "FFFFFF" : theme.text;
  const titleW = hasImage ? size.width - 1.72 : size.width * 0.55;
  const subtitleW = hasImage ? size.width - 2.2 : size.width * 0.52;
  const subtitle = data.subtitle?.trim() ?? "";
  const titleSize = fitBox(data.title, { w: titleW, h: 2.5 }, 40, 24, true);
  const titleHeight = heightOf(data.title, titleSize, titleW, true);
  // 두 줄까지는 원래 자리에 두고, 길면 위에서부터 채워 부제를 아래로 민다.
  const titleBox = titleHeight <= 1.5 ? { y: 2.02, h: 1.5 } : { y: 1.8, h: titleHeight };
  const subtitleY = titleBox.y + titleBox.h + 0.2;
  const subtitleSize = subtitle ? fitBox(subtitle, { w: subtitleW, h: Math.min(1.5, size.height - 0.6 - subtitleY) }, 17, 11) : 17;

  putText(slide, data.title, { x: 0.86, w: titleW, ...titleBox }, {
    fontFace, size: titleSize, bold: true, color: titleColor, valign: "middle",
  });
  putText(slide, subtitle, { x: 0.86, y: subtitleY, w: subtitleW, h: heightOf(subtitle, subtitleSize, subtitleW) }, {
    fontFace, size: subtitleSize, color: titleColor, transparency: hasImage ? 10 : 30,
  });

  if (!hasImage) {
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

/** 제목, 밑줄, 부제를 놓고 본문이 시작할 높이를 돌려준다. 제목이 두 줄이면 아래 요소가 그만큼 내려간다. */
function drawSlideHeader(
  slide: Slide,
  data: GeneratedSlide,
  theme: PptThemeDefinition,
  fontFace: string,
  size: SlideSizePreset,
  rule: number | null = 1.6,
) {
  const width = size.width - 1.72;
  const subtitle = data.subtitle?.trim() ?? "";
  const title = data.title.trim() || "정리";
  const titleSize = fitBox(title, { w: width, h: 0.92 }, 28, 18, true, 2);
  const titleHeight = heightOf(title, titleSize, width, true);
  const isOneLine = titleHeight <= 0.52;
  const titleBox = isOneLine ? { y: 0.82, h: 0.52 } : { y: 0.66, h: titleHeight };
  let y = titleBox.y + titleBox.h;

  putText(slide, title, { x: 0.86, w: width, ...titleBox }, {
    fontFace, size: titleSize, bold: true, color: theme.text, valign: "middle",
  });

  if (rule !== null) {
    slide.addShape("rect", {
      x: 0.86,
      y: y + 0.04,
      w: rule,
      h: 0.06,
      fill: { color: theme.accent },
      line: { color: theme.accent, transparency: 100 },
    });
    y += 0.14;
  }

  if (subtitle) {
    const subtitleSize = fitBox(subtitle, { w: width, h: 0.5 }, 14, 10);
    const height = Math.max(0.28, heightOf(subtitle, subtitleSize, width));

    putText(slide, subtitle, { x: 0.86, y: y + 0.06, w: width, h: height }, {
      fontFace, size: subtitleSize, color: theme.muted, valign: "middle",
    });
    y += 0.06 + height;
  }

  return Math.max(y + 0.1, 1.72);
}

function putBadge(slide: Slide, index: number, box: Box, fontFace: string, color: string, textColor: string) {
  slide.addShape("ellipse", { ...box, fill: { color }, line: { color, transparency: 100 } });
  putText(slide, String(index + 1), box, { fontFace, size: 10, bold: true, color: textColor, align: "center", valign: "middle" });
}

function drawContentSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  drawVariantBackdrop(slide, theme, size, data);
  drawFooterLabel(slide, theme, fontFace, size);

  const gridTop = drawSlideHeader(slide, data, theme, fontFace, size);
  const { bullets } = data;

  if (bullets.length === 0) {
    addPanel(slide, theme, 0.86, gridTop, size.width - 1.72, size.height - gridTop - 0.72, 2);
    putText(slide, "핵심 메시지를 입력해 주세요.", { x: 1.08, y: gridTop + 0.28, w: size.width - 2.2, h: 0.4 }, {
      fontFace, size: 15, color: theme.muted,
    });
    return;
  }

  const { columns, rows } = getGridShape(bullets.length);
  const gap = rows >= 4 ? 0.14 : 0.22;
  const cardW = (size.width - 1.72 - gap * (columns - 1)) / columns;
  const cardH = (size.height - gridTop - 0.72 - gap * (rows - 1)) / rows;
  const parts = bullets.map(splitBulletText);
  const pad = cardH < 1.2 ? 0.12 : 0.2;
  const badge = cardH < 1.2 ? 0.26 : 0.32;
  const leadBox = { w: cardW - pad * 2 - badge - 0.1, h: Math.min(0.62, cardH * 0.36) };
  const leadSize = fitAll(parts.map((part) => part.lead), leadBox, rows >= 3 ? 14 : columns >= 3 ? 16 : 18, 10, true, 2);
  const leadH = Math.max(badge, ...parts.map((part) => (part.lead ? heightOf(part.lead, leadSize, leadBox.w, true) : 0)));
  const detailTop = pad + leadH + (cardH < 1.2 ? 0.06 : 0.12);
  const detailBox = { w: cardW - pad * 2, h: cardH - detailTop - pad * 0.6 };
  const plainBox = { w: leadBox.w, h: cardH - pad * 1.2 };
  const bodyMax = rows >= 3 ? 13 : columns >= 3 ? 15 : 17;
  const bodySize = Math.min(
    fitAll(parts.filter((part) => part.lead).map((part) => part.detail), detailBox, bodyMax, 9),
    fitAll(parts.filter((part) => !part.lead).map((part) => part.detail), plainBox, bodyMax + 1, 9),
  );

  parts.forEach((part, index) => {
    const x = 0.86 + (index % columns) * (cardW + gap);
    const y = gridTop + Math.floor(index / columns) * (cardH + gap);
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

    if (part.lead) {
      putBadge(slide, index, { x: x + pad, y: y + pad, w: badge, h: badge }, fontFace, badgeColor, theme.markerText);
      putText(slide, part.lead, { x: x + pad + badge + 0.1, y: y + pad, w: leadBox.w, h: leadH }, {
        fontFace, size: leadSize, bold: true, color: theme.text, valign: "middle",
      });
      putText(slide, part.detail, { x: x + pad, y: y + detailTop, ...detailBox }, {
        fontFace, size: bodySize, color: theme.muted,
      });
      return;
    }

    putBadge(slide, index, { x: x + pad, y: y + (cardH - badge) / 2, w: badge, h: badge }, fontFace, badgeColor, theme.markerText);
    putText(slide, part.detail, { x: x + pad + badge + 0.1, y: y + pad * 0.6, ...plainBox }, {
      fontFace, size: bodySize, color: theme.text, valign: "middle",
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

  putText(slide, getSectionNumber(data.slideNumber), { x: 0, y: 1.45, w: size.width, h: 0.3 }, {
    fontFace, size: 14, bold: true, color: theme.sectionText, transparency: 14, align: "center",
  });

  const titleW = size.width - 2.2;
  const titleSize = fitBox(data.title, { w: titleW, h: 1.9 }, 34, 22, true);
  const titleH = Math.max(1.08, heightOf(data.title, titleSize, titleW, true));
  const subtitle = data.subtitle?.trim() ?? "";
  const subtitleW = size.width - 2.9;
  const subtitleSize = subtitle ? fitBox(subtitle, { w: subtitleW, h: 1.2 }, 16, 11) : 16;

  putText(slide, data.title, { x: 1.1, y: 2.36, w: titleW, h: titleH }, {
    fontFace, size: titleSize, bold: true, color: theme.sectionText, align: "center", valign: "middle",
  });
  putText(slide, subtitle, { x: 1.45, y: 2.36 + titleH + 0.14, w: subtitleW, h: Math.max(0.5, heightOf(subtitle, subtitleSize, subtitleW)) }, {
    fontFace, size: subtitleSize, color: theme.sectionText, transparency: 28, align: "center",
  });

  drawFooterLabel(slide, { ...theme, footer: theme.sectionText }, fontFace, size);
}

function drawComparisonSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  drawVariantBackdrop(slide, theme, size, data);
  drawFooterLabel(slide, theme, fontFace, size);

  const columns = splitBalanced(data.bullets);
  const headings = getComparisonHeadings(data.subtitle);
  const top = drawSlideHeader(slide, data, theme, fontFace, size, null);
  const columnW = (size.width - 2.34) / 2;
  const panelH = size.height - top - 0.72;
  const headingBox = { w: columnW - 0.44, h: 0.56 };
  const headingSize = fitAll([...headings], headingBox, 18, 11, true, 2);
  const headingH = Math.max(0.28, ...headings.map((heading) => heightOf(heading, headingSize, headingBox.w, true)));
  const listTop = top + 0.24 + headingH + 0.16;
  const listBox = { w: columnW - 0.56, h: top + panelH - 0.2 - listTop };
  const bulletSize = Math.min(...columns.map((bullets) => fitBullets(bullets, listBox, 17)));

  slide.addShape("line", {
    x: size.width / 2,
    y: top + 0.2,
    w: 0,
    h: panelH - 0.4,
    line: { color: theme.border, width: 1.1 },
  });

  columns.forEach((bullets, side) => {
    const x = 0.76 + side * (columnW + 0.82);

    addPanel(slide, theme, x, top, columnW, panelH, 2);
    putText(slide, headings[side], { x: x + 0.22, y: top + 0.24, w: headingBox.w, h: headingH }, {
      fontFace, size: headingSize, bold: true, color: theme.text,
    });
    addBulletList({
      slide,
      bullets,
      box: { x: x + 0.28, y: listTop, ...listBox },
      fontFace,
      fontSize: bulletSize,
      markerColor: side ? theme.accent : theme.muted,
      textColor: theme.text,
    });
  });
}

function drawSummarySlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  drawVariantBackdrop(slide, theme, size, data);
  drawFooterLabel(slide, theme, fontFace, size);

  const top = drawSlideHeader(slide, { ...data, subtitle: "" }, theme, fontFace, size, 1.18) + 0.12;
  const label = data.subtitle?.trim() || "감사합니다.";
  const labelBox = { x: 1.16, y: size.height - 1.24, w: size.width - 2.32, h: 0.58 };
  const bottom = size.height - 1.28 - 0.18;
  const columns = data.bullets.length > 6 ? 2 : 1;
  const rows = Math.max(1, Math.ceil(data.bullets.length / columns));
  const gap = rows > 5 ? 0.12 : 0.2;
  const rowW = (size.width - 1.84 - 0.2 * (columns - 1)) / columns;
  const rowH = Math.min(0.94, (bottom - top - gap * (rows - 1)) / rows);
  const badge = Math.min(0.32, rowH - 0.1);
  const textBox = { w: rowW - 0.18 - badge - 0.16 - 0.2, h: rowH - 0.08 };
  const textSize = fitAll(data.bullets, textBox, 18, 10);

  data.bullets.forEach((bullet, index) => {
    const x = 0.92 + Math.floor(index / rows) * (rowW + 0.2);
    const y = top + (index % rows) * (rowH + gap);

    slide.addShape("roundRect", {
      x,
      y,
      w: rowW,
      h: rowH,
      rectRadius: 0.06,
      fill: { color: theme.panel, transparency: 0 },
      line: { color: theme.border, width: 0.8 },
    });
    putBadge(slide, index, { x: x + 0.18, y: y + (rowH - badge) / 2, w: badge, h: badge }, fontFace, theme.accent, theme.markerText);
    putText(slide, bullet, { x: x + 0.18 + badge + 0.16, y: y + 0.04, ...textBox }, {
      fontFace, size: textSize, color: theme.text, valign: "middle",
    });
  });

  addPanel(slide, theme, 0.92, size.height - 1.28, size.width - 1.84, 0.66, 2);
  putText(slide, label, labelBox, {
    fontFace, size: fitBox(label, labelBox, 14, 10, true), bold: true, color: theme.text, align: "center", valign: "middle",
  });
}

function drawImageContentSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  drawVariantBackdrop(slide, theme, size, data);
  drawFooterLabel(slide, theme, fontFace, size);

  const top = drawSlideHeader(slide, data, theme, fontFace, size);
  const height = size.height - top - 0.7;
  const imageX = size.width * 0.54;
  const imageW = size.width - imageX - 0.86;
  const hasImage = Boolean(
    data.imageData && putCoverImage(slide, data.imageData, { x: imageX, y: top, w: imageW, h: height }),
  );
  const textW = hasImage ? imageX - 0.86 - 0.24 : size.width - 1.72;
  const listBox = { x: 1.08, y: top + 0.26, w: textW - 0.44, h: height - 0.46 };

  addPanel(slide, theme, 0.86, top, textW, height, 2);
  addBulletList({
    slide,
    bullets: data.bullets,
    box: listBox,
    fontFace,
    fontSize: fitBullets(data.bullets, listBox, 18),
    markerColor: theme.accent,
    textColor: theme.text,
  });
}

/** 값 표시 형식. 소수 자릿수와 단위를 자료에 맞춘다. */
function chartValueFormat(values: number[], unit?: string) {
  const decimals = Math.min(3, Math.max(...values.map((value) => String(value).split(".")[1]?.length ?? 0)));
  return `#,##0${decimals > 0 ? `.${"0".repeat(decimals)}` : ""}${unit ? `"${unit.replace(/["\\]/g, "")}"` : ""}`;
}

function drawChartSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  drawVariantBackdrop(slide, theme, size, data);
  drawFooterLabel(slide, theme, fontFace, size);

  const top = drawSlideHeader(slide, data, theme, fontFace, size);
  const { chart } = data;

  if (chart && chart.labels.length > 0) {
    const isRound = chart.chartType === "pie" || chart.chartType === "doughnut";
    const format = chartValueFormat(chart.values, chart.unit);

    slide.addChart(
      chart.chartType,
      [{ name: data.title, labels: chart.labels, values: chart.values, unit: chart.unit }],
      {
        x: 0.9,
        y: top + 0.08,
        w: size.width - 1.8,
        h: size.height - top - 0.88,
        showTitle: false,
        showLegend: isRound,
        legendPos: "b",
        legendColor: theme.text,
        legendFontFace: fontFace,
        legendFontSize: 12,
        chartColors: getChartPalette(theme),
        showValue: true,
        showPercent: false,
        dataLabelFormatCode: format,
        dataLabelFontFace: fontFace,
        dataLabelFontSize: chart.labels.length > 14 ? 9 : 12,
        // 원형 차트의 값은 조각 위에, 막대와 선의 값은 바탕 위에 놓인다.
        dataLabelColor: isRound ? theme.markerText : theme.text,
        ...(isRound ? {} : { dataLabelPosition: chart.chartType === "line" ? ("t" as const) : ("outEnd" as const) }),
        valAxisLabelColor: theme.muted,
        valAxisLabelFontFace: fontFace,
        valGridLine: { color: theme.border, size: 0.5 },
        catAxisLabelColor: theme.muted,
        catAxisLabelFontFace: fontFace,
        catAxisLabelFontSize: chart.labels.length > 14 ? 9 : 11,
      },
    );
  } else if (data.bullets.length > 0) {
    const listBox = { x: 1.08, y: top + 0.28, w: size.width - 2.2, h: size.height - top - 1.2 };

    addPanel(slide, theme, 0.86, top, size.width - 1.72, size.height - top - 0.7, 2);
    addBulletList({
      slide,
      bullets: data.bullets,
      box: listBox,
      fontFace,
      fontSize: fitBullets(data.bullets, listBox, 18),
      markerColor: theme.accent,
      textColor: theme.text,
    });
  }
}

function drawKpiSlide({ slide, data, theme, fontFace, size }: RenderSlideOptions) {
  drawVariantBackdrop(slide, theme, size, data);
  drawFooterLabel(slide, theme, fontFace, size);

  const top = drawSlideHeader(slide, data, theme, fontFace, size);
  const cards = data.kpiCards ?? [];
  const { columns, rows } = getGridShape(cards.length);
  const gap = rows >= 3 ? 0.18 : 0.28;
  const panelW = (size.width - 1.72 - gap * (columns - 1)) / columns;
  const panelH = (size.height - top - 0.72 - gap * (rows - 1)) / rows;
  const pad = panelH < 1.6 ? 0.12 : 0.2;
  const w = panelW - pad * 2;
  const valueSize = fitAll(cards.map((card) => card.value), { w, h: panelH * 0.38 }, rows === 1 ? 36 : 30, 18, true, 1);
  const labelSize = fitAll(cards.map((card) => card.label), { w, h: panelH * 0.26 }, rows === 1 ? 18 : 16, 10, true, 2);
  const valueH = Math.max(0, ...cards.map((card) => heightOf(card.value, valueSize, w, true)));
  const labelH = Math.max(0, ...cards.map((card) => heightOf(card.label, labelSize, w, true)));
  const detailTop = pad + valueH + 0.06 + labelH + 0.08;
  const detailBox = { w, h: Math.max(0.2, panelH - detailTop - pad * 0.7) };
  const detailSize = fitAll(cards.map((card) => card.description?.trim() ?? ""), detailBox, rows === 1 ? 16 : 14, 9);

  cards.forEach((card, index) => {
    const x = 0.86 + (index % columns) * (panelW + gap);
    const y = top + Math.floor(index / columns) * (panelH + gap);

    addPanel(slide, theme, x, y, panelW, panelH, 2);
    putText(slide, card.value, { x: x + pad, y: y + pad, w, h: valueH }, { fontFace, size: valueSize, bold: true, color: theme.accent });
    putText(slide, card.label, { x: x + pad, y: y + pad + valueH + 0.06, w, h: labelH }, { fontFace, size: labelSize, bold: true, color: theme.text });
    putText(slide, card.description?.trim() ?? "", { x: x + pad, y: y + detailTop, ...detailBox }, { fontFace, size: detailSize, color: theme.muted });
  });
}

/** 그림을 배경으로 깔고 글자가 읽히도록 테마 배경색을 반투명하게 덮는다. */
function drawImageBackground({ slide, data, size, theme }: RenderSlideOptions) {
  if (!data.imageData || !putCoverImage(slide, data.imageData, { x: 0, y: 0, w: size.width, h: size.height })) {
    return;
  }

  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: size.width,
    h: size.height,
    fill: { color: theme.background, transparency: 35 },
    line: { color: theme.background, transparency: 100 },
  });
}

function drawImageDeckSlide({ slide, data, size, fontFace }: RenderSlideOptions) {
  if (data.imageData && putCoverImage(slide, data.imageData, { x: 0, y: 0, w: size.width, h: size.height })) {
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
  putText(slide, "그림을 읽지 못했습니다. 이 장의 이미지를 다시 만들어 주세요.", { x: 0.75, y: size.height / 2 - 0.3, w: size.width - 1.5, h: 0.6 }, {
    fontFace, size: 16, color: "94A3B8", align: "center", valign: "middle",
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
