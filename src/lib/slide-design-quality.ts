import type { GeneratedSlide, SlideType } from "@/types";

export type ContentLayout = "feature-cards" | "card-grid" | "compact-grid";

/**
 * Browser preview and PowerPoint export share these decisions so that a deck
 * keeps the same visual rhythm after download.
 */
export function getContentLayout(bullets: string[]): ContentLayout {
  if (bullets.length <= 3) {
    return "feature-cards";
  }

  if (bullets.length <= 6) {
    return "card-grid";
  }

  return "compact-grid";
}

export function splitBulletText(value: string) {
  const text = value.trim();
  const match = text.match(/^(.{2,30}?)(?:\s*[:：]\s*|\s+[—–-]\s+)(.+)$/u);

  if (!match) {
    return { lead: "", detail: text };
  }

  return {
    lead: match[1].trim(),
    detail: match[2].trim(),
  };
}

export function splitBalanced<T>(items: T[]) {
  const midpoint = Math.ceil(items.length / 2);
  return [items.slice(0, midpoint), items.slice(midpoint)] as const;
}

export function getVisibleBullets(slide: GeneratedSlide, compact: boolean) {
  if (!compact) {
    return slide.bullets;
  }

  const limitByType: Record<SlideType, number> = {
    title: 0,
    section: 0,
    content: 4,
    comparison: 6,
    summary: 4,
    image_content: 4,
    chart: 3,
    kpi: 0,
  };

  return slide.bullets.slice(0, limitByType[slide.type]);
}

export function getGridShape(itemCount: number) {
  if (itemCount <= 3) {
    return { columns: Math.max(itemCount, 1), rows: 1 };
  }

  if (itemCount <= 4) {
    return { columns: 2, rows: 2 };
  }

  return { columns: 3, rows: Math.ceil(itemCount / 3) };
}

export function getChartRange(values: number[]) {
  const finiteValues = values.filter(Number.isFinite);
  const max = Math.max(...finiteValues, 0);
  const min = Math.min(...finiteValues, 0);
  const span = Math.max(max - min, 1);

  return { min, max, span };
}

export function getChartPercent(value: number, values: number[]) {
  const { min, span } = getChartRange(values);
  return Math.max(8, Math.min(100, ((value - min) / span) * 82 + 12));
}

export function formatChartValue(value: number, unit?: string) {
  return `${new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 1,
  }).format(value)}${unit ?? ""}`;
}
