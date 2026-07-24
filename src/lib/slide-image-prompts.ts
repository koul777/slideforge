import type {
  DeckFormat,
  GeneratedSlide,
  SlideType,
  ThemeId,
  Tone,
  VisualStyle,
} from "@/types";

import {
  appendImageQualityFooter,
  buildThemeDesignHint,
  getSlideLayoutPattern,
  IMAGE_RENDER_QUALITY_FOOTER,
  OPENAI_SLIDE_ARTIFACT_RULES,
} from "@/lib/slide-design-direction";

export interface BuildPromptContext {
  theme: ThemeId;
  visualStyle: VisualStyle;
  deckFormat: DeckFormat;
  deckTitle: string;
  stylePrompt?: string;
  purpose?: string;
  tone?: Tone;
  content?: string;
  totalSlides?: number;
  /** GPT가 작성한 덱 공통 디자인 시스템 (영문) */
  designSystem?: string;
}

const DESIGN_SYSTEM_HEADER = "[DECK DESIGN SYSTEM — apply consistently]";
const SLIDE_BRIEF_HEADER = "[THIS SLIDE]";
const THEME_DIRECTION_HEADER = "[THEME & STYLE DIRECTION]";

/** GPT가 이미 작성한 완전한 프롬프트인지 판별 */
function hasBespokePrompt(slide: GeneratedSlide) {
  const prompt = slide.imagePrompt?.trim() ?? "";
  return prompt.length >= 120;
}

function getLayoutHint(type: SlideType, slideNumber: number, slide?: GeneratedSlide) {
  const pattern = getSlideLayoutPattern(type, slideNumber, {
    bulletCount: slide?.bullets?.filter(Boolean).length ?? 0,
    title: slide?.title,
  });

  const typeNotes: Partial<Record<SlideType, string>> = {
    title: "Premium keynote opener — Apple WWDC / Stripe launch quality.",
    section: "Magazine editorial chapter page — dramatic transition.",
    content: "Readable Korean text in numbered card grid — large card body, wrapped lines, no tiny captions.",
    chart: "YC Series A data slide — custom infographic, believable labeled data.",
    kpi: "Executive dashboard UI — polished metric cards.",
  };

  return [pattern, typeNotes[type] ?? ""].filter(Boolean).join(" ");
}

function buildThemeDirectionBlock(context: BuildPromptContext) {
  return [
    THEME_DIRECTION_HEADER,
    buildThemeDesignHint(context.theme, context.visualStyle, context.stylePrompt),
    context.tone ? `Presentation tone: ${context.tone}.` : "",
    context.purpose?.trim() ? `Audience & purpose: ${context.purpose.trim()}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function formatBulletAsCardLines(bullet: string, index: number): string[] {
  const trimmed = bullet.trim();
  const fallback = trimmed.slice(0, 110).trim();
  const titleDelimiter = trimmed.indexOf(":");

  if (titleDelimiter > 0 && titleDelimiter <= 28) {
    const title = trimmed.slice(0, titleDelimiter).trim() || `Item ${index + 1}`;
    const body = trimmed.slice(titleDelimiter + 1).trim() || "-";
    return [
      `CARD ${index + 1} TITLE: ${title}`,
      `CARD ${index + 1} BODY: ${body}`,
    ];
  }

  return [
    `CARD ${index + 1} TITLE: ${fallback.slice(0, 20) || `Item ${index + 1}`}`,
    `CARD ${index + 1} BODY: ${fallback}`,
  ];
}

/** GPT 프롬프트가 없을 때 슬라이드 데이터로 조립하는 폴백 브리프 */
function buildFallbackBrief(slide: GeneratedSlide, context: BuildPromptContext) {
  const lines: string[] = [];
  const bulletCount = slide.bullets.filter(Boolean).length;
  const useFeatureGrid =
    bulletCount >= 2 &&
    (slide.type === "content" || slide.type === "summary" || slide.type === "comparison");

  if (slide.title?.trim()) {
    lines.push(`HEADER: 「${slide.title.trim()}」`);
  }

  if (slide.subtitle?.trim()) {
    lines.push(`INTRO: 「${slide.subtitle.trim()}」`);
  }

  const bullets = slide.bullets.filter(Boolean).slice(0, 8);

  if (bullets.length > 0 && useFeatureGrid) {
    bullets.forEach((bullet, index) => {
      lines.push(...formatBulletAsCardLines(bullet, index));
    });
  } else if (bullets.length > 0) {
    lines.push(
      "BODY:",
      ...bullets.map((bullet) => `• 「${bullet.trim()}」`),
    );
  }

  if (slide.notes?.trim() && useFeatureGrid) {
    lines.push(`FOOTER NOTE: 「${slide.notes.trim()}」`);
  }

  if (slide.kpiCards?.length) {
    lines.push(
      "KPI METRICS (render as dashboard cards):",
      ...slide.kpiCards.slice(0, 4).map((card) => `${card.value} — ${card.label}`),
    );
  }

  if (slide.chart && slide.chart.labels.length > 0) {
    const pairs = slide.chart.labels
      .slice(0, 5)
      .map((label, index) => `${label}: ${slide.chart!.values[index] ?? 0}`)
      .join(", ");
    lines.push(`CHART (${slide.chart.chartType}, render as custom infographic): ${pairs}`);
  }

  const slidePosition =
    context.totalSlides && context.totalSlides > 1
      ? `Slide ${slide.slideNumber} of ${context.totalSlides}.`
      : "";

  return [
    "ARTIFACT SPEC: One finished 16:9 slide. Render ALL lines below. Structured, readable card layout is mandatory.",
    OPENAI_SLIDE_ARTIFACT_RULES,
    "",
    "TYPOGRAPHY: headline 34-44pt feel, card title 22-26pt, card body 22-26pt. Card body must be readable in preview, never tiny.",
    "CARD TEXT PLACEMENT: put each card body in the central reading area with 2-3 wrapped Korean lines; do not place one tiny line at the top of a large empty card.",
    "",
    slidePosition,
    getLayoutHint(slide.type, slide.slideNumber, slide),
    `Presentation: "${context.deckTitle}".`,
    buildThemeDirectionBlock(context),
    "",
    lines.length > 0
      ? "Render this Korean text exactly (every line below must appear in the slide):"
      : "Write substantive Korean content in cards; render inside slide.",
    ...lines,
    "",
    IMAGE_RENDER_QUALITY_FOOTER,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * 최종 이미지 프롬프트 조립.
 * GPT가 작성한 bespoke 프롬프트가 있으면 designSystem·테마 방향·품질 푸터를 보강한다.
 */
export function buildVisualSlideImagePrompt(slide: GeneratedSlide, context: BuildPromptContext) {
  const existing = slide.imagePrompt?.trim() ?? "";

  if (existing.startsWith(DESIGN_SYSTEM_HEADER) || existing.startsWith(SLIDE_BRIEF_HEADER)) {
    return appendImageQualityFooter(existing);
  }

  const designSystem = context.designSystem?.trim();
  const themeBlock = buildThemeDirectionBlock(context);
  const core = hasBespokePrompt(slide) ? existing : buildFallbackBrief(slide, context);

  const assembled = designSystem
    ? [DESIGN_SYSTEM_HEADER, designSystem, "", themeBlock, "", SLIDE_BRIEF_HEADER, core].join("\n")
    : [themeBlock, "", core].join("\n");

  return appendImageQualityFooter(assembled);
}

export function enrichSlidesForImageDeck(
  slides: GeneratedSlide[],
  context: BuildPromptContext,
): GeneratedSlide[] {
  return slides.map((slide) => ({
    ...slide,
    imagePrompt: buildVisualSlideImagePrompt(slide, {
      ...context,
      totalSlides: slides.length,
    }),
  }));
}
