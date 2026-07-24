import type { GeneratedSlide, SlideType } from "@/types";

export const MAX_AI_REQUEST_BYTES = 768 * 1024;
export const MAX_SOURCE_CHARS = 200_000;

export const SLIDE_TYPES: readonly SlideType[] = [
  "title",
  "content",
  "section",
  "comparison",
  "summary",
  "image_content",
  "chart",
  "kpi",
];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isBoundedString(value: unknown, max: number, min = 0): value is string {
  return typeof value === "string" && value.length >= min && value.length <= max;
}

export function isOneOf<T extends string>(
  value: unknown,
  values: readonly T[],
): value is T {
  return typeof value === "string" && values.includes(value as T);
}

export function isValidSlideCount(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 2 && Number(value) <= 30;
}

function isBoundedStringArray(
  value: unknown,
  maxItems: number,
  maxChars: number,
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxItems &&
    value.every((item) => isBoundedString(item, maxChars))
  );
}

export function isSafeSlideInput(value: unknown): value is GeneratedSlide {
  if (!isRecord(value)) {
    return false;
  }

  if (
    !isBoundedString(value.id, 256, 1) ||
    !Number.isInteger(value.slideNumber) ||
    Number(value.slideNumber) < 1 ||
    Number(value.slideNumber) > 1000 ||
    !isOneOf(value.type, SLIDE_TYPES) ||
    !isBoundedString(value.title, 500, 1) ||
    !isBoundedStringArray(value.bullets, 20, 2000) ||
    !isBoundedString(value.notes, 20_000)
  ) {
    return false;
  }

  if (
    (value.subtitle !== undefined && !isBoundedString(value.subtitle, 2000)) ||
    (value.sourceRefs !== undefined && !isBoundedStringArray(value.sourceRefs, 12, 1000)) ||
    (value.imagePrompt !== undefined && !isBoundedString(value.imagePrompt, 30_000)) ||
    (value.imageData !== undefined &&
      (!isBoundedString(value.imageData, 12_000_000) ||
        !value.imageData.startsWith("data:image/"))) ||
    (value.textOverlayMode !== undefined && typeof value.textOverlayMode !== "boolean")
  ) {
    return false;
  }

  if (value.chart !== undefined) {
    if (!isRecord(value.chart)) {
      return false;
    }

    const labels = value.chart.labels;
    const values = value.chart.values;

    if (
      !isOneOf(value.chart.chartType, ["bar", "line", "pie", "doughnut"] as const) ||
      !isBoundedStringArray(labels, 50, 500) ||
      !Array.isArray(values) ||
      values.length > 50 ||
      values.length !== labels.length ||
      !values.every((item) => typeof item === "number" && Number.isFinite(item)) ||
      (value.chart.unit !== undefined && !isBoundedString(value.chart.unit, 50))
    ) {
      return false;
    }
  }

  if (value.kpiCards !== undefined) {
    if (
      !Array.isArray(value.kpiCards) ||
      value.kpiCards.length > 20 ||
      !value.kpiCards.every(
        (item) =>
          isRecord(item) &&
          isBoundedString(item.value, 200) &&
          isBoundedString(item.label, 500) &&
          (item.description === undefined || isBoundedString(item.description, 2000)),
      )
    ) {
      return false;
    }
  }

  return true;
}

export function hasOversizedRequestBody(
  request: Request,
  maxBytes = MAX_AI_REQUEST_BYTES,
) {
  const raw = request.headers.get("content-length");

  if (!raw) {
    return false;
  }

  const length = Number(raw);
  return !Number.isSafeInteger(length) || length < 0 || length > maxBytes;
}

/** Remove image bytes and unknown fields before a slide is embedded in an AI prompt. */
export function slideForPrompt(slide: GeneratedSlide) {
  return {
    slideNumber: slide.slideNumber,
    type: slide.type,
    title: slide.title,
    subtitle: slide.subtitle,
    bullets: slide.bullets,
    notes: slide.notes,
    sourceRefs: slide.sourceRefs,
    imagePrompt: slide.imagePrompt,
    chart: slide.chart,
    kpiCards: slide.kpiCards,
  };
}
