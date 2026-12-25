import {
  formatChartValue,
  getChartRange,
  getComparisonHeadings,
  getGridShape,
  splitBalanced,
  splitBulletText,
} from "@/lib/slide-design-quality";
import { fitFontSize, measureText, textHeight } from "@/lib/text-fit";
import type { ChartSpec, GeneratedSlide } from "@/types";

/**
 * 화면 미리보기의 글자 크기를 정한다. 단위는 가로 960, 세로 540짜리 가상 슬라이드의 포인트이고,
 * 화면에서는 미리보기 폭에 비례해 커지고 작아진다. 그래서 창 크기가 달라도 줄바꿈과 배치가 같다.
 */
export const PREVIEW = { width: 960, padding: 34, top: 60, bodyHeight: 446 };
/** 본문 줄 간격 */
export const BODY_LINE = 1.4;

const INNER = PREVIEW.width - PREVIEW.padding * 2;

interface Area {
  w: number;
  h: number;
}

function fit(texts: string[], { w, h }: Area, max: number, min: number, options: { bold?: boolean; maxLines?: number; lineHeight?: number } = {}) {
  return Math.min(
    max,
    ...texts.filter(Boolean).map((text) => fitFontSize(text, { width: w, height: h, max, min, lineHeight: BODY_LINE, ...options })),
  );
}

function tallest(texts: string[], size: number, width: number, bold = false) {
  return Math.max(0, ...texts.map((text) => (text ? textHeight(text, size, width, bold, BODY_LINE) : 0)));
}

function fitList(items: string[], { w, h }: Area, max: number, gap: number) {
  let size = max;
  while (size > 6 && items.reduce((sum, item) => sum + textHeight(item, size, w, false, BODY_LINE) + gap, -gap) > h) size -= 0.5;
  return size;
}

function fitHeading(slide: GeneratedSlide, width: number, title: { h: number; max: number; min: number; maxLines?: number }, subtitleH: number, subtitleMax: number) {
  const titleSize = fitFontSize(slide.title, { width, height: title.h, bold: true, ...title });
  const subtitle = slide.subtitle?.trim() ?? "";
  const subtitleSize = fit([subtitle], { w: width, h: subtitleH }, subtitleMax, 10);
  const height = textHeight(slide.title, titleSize, width, true) + (subtitle ? 6 + textHeight(subtitle, subtitleSize, width, false, BODY_LINE) : 0);
  return { title: titleSize, subtitle: subtitleSize, height };
}

export function fitPreview(slide: GeneratedSlide, hasVisual = true) {
  if (slide.type === "title") {
    return fitHeading(slide, hasVisual ? INNER * 0.56 : INNER * 0.9, { h: 230, max: 46, min: 24 }, 90, 18);
  }
  if (slide.type === "section") {
    return fitHeading(slide, INNER * 0.72, { h: 210, max: 42, min: 24 }, 90, 18);
  }
  if (slide.type === "image_content") {
    return fitHeading(slide, INNER * 0.43, { h: 140, max: 26, min: 17, maxLines: 4 }, 60, 14);
  }
  return fitHeading(slide, INNER, { h: 76, max: 30, min: 18, maxLines: 2 }, 42, 15);
}

/** 제목 아래에 남는 높이 */
function bodyBelow(slide: GeneratedSlide) {
  return PREVIEW.bodyHeight - fitPreview(slide).height - 16;
}

export function fitContent(slide: GeneratedSlide) {
  const { columns, rows } = getGridShape(slide.bullets.length);
  const dense = rows >= 3;
  const gap = dense ? 10 : 16;
  const pad = dense ? 10 : 18;
  const w = (INNER - gap * (columns - 1)) / columns - pad * 2 - 2;
  const h = (bodyBelow(slide) - gap * (rows - 1)) / rows - pad * 2 - 2 - (dense ? 18 : 26);
  const parts = slide.bullets.map(splitBulletText);
  const leads = parts.map((part) => part.lead);
  const lead = fit(leads, { w, h: h * 0.4 }, dense ? 14 : columns >= 3 ? 17 : 19, 10, { bold: true });
  const leadH = tallest(leads, lead, w, true);
  const detail = Math.min(
    fit(parts.filter((part) => part.lead).map((part) => part.detail), { w, h: h - leadH - 4 }, dense ? 13 : columns >= 3 ? 15 : 16.5, 9),
    fit(parts.filter((part) => !part.lead).map((part) => part.detail), { w, h }, dense ? 14 : 17, 9),
  );
  return { columns, rows, gap, pad, lead, detail, dense };
}

export function fitComparison(slide: GeneratedSlide) {
  const headings = getComparisonHeadings(slide.subtitle);
  const w = (INNER - 16) / 2 - 42;
  const heading = fit([...headings], { w: w - 38, h: 48 }, 18, 11, { bold: true, maxLines: 2 });
  const headingH = Math.max(28, tallest([...headings], heading, w - 38, true));
  const lists = splitBalanced(slide.bullets);
  const h = bodyBelow(slide) - 42 - headingH - 12;
  return { heading, headingH, bullet: Math.min(...lists.map((list) => fitList(list, { w: w - 16, h }, 17, 10))) };
}

export function fitSummary(slide: GeneratedSlide) {
  const count = Math.max(slide.bullets.length, 1);
  const columns = count <= 3 ? 1 : 2;
  const rows = Math.ceil(count / columns);
  const gap = rows >= 4 ? 10 : 14;
  const w = (INNER - gap * (columns - 1)) / columns - 34 - 40;
  const h = (bodyBelow(slide) - gap * (rows - 1)) / rows - 22;
  return { columns, rows, gap, bullet: fit(slide.bullets, { w, h }, 18, 9) };
}

export function fitImageList(slide: GeneratedSlide) {
  return fitList(slide.bullets, { w: INNER * 0.43 - 16, h: bodyBelow(slide) }, 17, 10);
}

export function fitKpi(slide: GeneratedSlide) {
  const cards = slide.kpiCards ?? [];
  const { columns, rows } = getGridShape(cards.length);
  const gap = rows >= 3 ? 10 : 16;
  const pad = rows >= 3 ? 10 : 18;
  const w = (INNER - gap * (columns - 1)) / columns - pad * 2 - 2;
  const h = (bodyBelow(slide) - gap * (rows - 1)) / rows - pad * 2 - 2;
  const value = fit(cards.map((card) => card.value), { w, h: h * 0.42 }, rows === 1 ? 40 : 32, 18, { bold: true, maxLines: 1, lineHeight: 1.24 });
  const valueH = Math.max(0, ...cards.map((card) => textHeight(card.value, value, w, true)));
  const labels = cards.map((card) => card.label);
  const label = fit(labels, { w, h: h * 0.26 }, rows === 1 ? 18 : 16, 10, { bold: true, maxLines: 2 });
  const rest = h - valueH - tallest(labels, label, w, true) - 10;
  return { columns, rows, gap, pad, value, label, detail: fit(cards.map((card) => card.description ?? ""), { w, h: rest }, rows === 1 ? 16 : 14, 9) };
}

const CHART_PAD = 18;

export function fitBars(slide: GeneratedSlide, chart: ChartSpec) {
  const step = (INNER - CHART_PAD * 2 - 2) / chart.labels.length;
  const labelW = step * 0.94;
  const label = fit(chart.labels, { w: labelW, h: 56 }, 14, 7);
  const labelH = tallest(chart.labels, label, labelW);
  const widest = Math.max(...chart.values.map((value) => measureText(formatChartValue(value, chart.unit), 1, true)));
  const value = Math.min(15, (step * 0.96) / widest);
  const { min, max } = getChartRange(chart.values);
  const valueH = value * BODY_LINE + 4;
  const plot = bodyBelow(slide) - CHART_PAD * 2 - 2 - labelH - 8 - valueH * (min < 0 ? 2 : 1);
  const at = (item: number) => valueH + plot * (1 - (item - min) / (max - min || 1));
  return { step, label, labelH, value, valueH, plot, zero: at(0), tops: chart.values.map(at) };
}

export function fitRound(slide: GeneratedSlide, chart: ChartSpec) {
  const h = bodyBelow(slide) - CHART_PAD * 2 - 2;
  const columns = chart.labels.length > 9 ? 2 : 1;
  const rows = Math.ceil(chart.labels.length / columns);
  const w = (INNER * 0.5) / columns - 30;
  const texts = chart.labels.map((label, index) => `${label}  ${formatChartValue(chart.values[index], chart.unit)}`);
  return { diameter: Math.min(h * 0.94, INNER * 0.36), columns, rows, label: fit(texts, { w, h: Math.min(h / rows - 4, 48) }, 16, 7) };
}
