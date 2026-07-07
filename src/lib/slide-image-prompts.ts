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

function getLayoutHint(type: SlideType, slideNumber: number) {
  const pattern = getSlideLayoutPattern(type, slideNumber);

  const typeNotes: Partial<Record<SlideType, string>> = {
    title: "Premium keynote opener — Apple WWDC / Stripe launch quality.",
    section: "Magazine editorial chapter page — dramatic transition.",
    content: "Swiss grid discipline — readable dense text in structured cards.",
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

/** GPT 프롬프트가 없을 때 슬라이드 데이터로 조립하는 폴백 브리프 */
function buildFallbackBrief(slide: GeneratedSlide, context: BuildPromptContext) {
  const lines: string[] = [];

  if (slide.title?.trim()) {
    lines.push(`HEADLINE (render exactly, Korean): 「${slide.title.trim()}」`);
  }

  if (slide.subtitle?.trim()) {
    lines.push(`SUBHEAD (render exactly, Korean): 「${slide.subtitle.trim()}」`);
  }

  const bullets = slide.bullets.filter(Boolean).slice(0, 12);

  if (bullets.length > 0) {
    lines.push(
      "BULLETS (render as clean bullet list inside frosted cards or two columns, Korean):",
      ...bullets.map((bullet) => `• ${bullet.trim()}`),
    );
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

  if (slide.notes?.trim()) {
    lines.push(`Message direction: ${slide.notes.trim()}`);
  }

  const slidePosition =
    context.totalSlides && context.totalSlides > 1
      ? `Slide ${slide.slideNumber} of ${context.totalSlides}.`
      : "";

  return [
    "ARTIFACT SPEC (OpenAI): One finished 16:9 presentation slide. Real text rendered inside — not an illustration of a slide.",
    OPENAI_SLIDE_ARTIFACT_RULES,
    "",
    "DESIGN:",
    "BACKGROUND: Soft gradient or clean solid from deck palette — never generic AI purple-blue gradient unless specified.",
    "TYPOGRAPHY: Bold geometric sans headline, medium subhead, regular body 1.55 line-height. Pretendard/Inter style Korean.",
    "COMPONENTS: Frosted-glass cards, thin-line icons (NOT icons in colored circles), 1px borders, soft shadows.",
    "AVOID: clipart, stock photos, business handshakes, 3D WordArt, neon, identical title-bullet-image template.",
    "",
    slidePosition,
    getLayoutHint(slide.type, slide.slideNumber),
    `Presentation: "${context.deckTitle}".`,
    buildThemeDirectionBlock(context),
    "",
    lines.length > 0
      ? "TEXT AND DATA TO RENDER INSIDE THE SLIDE (crisp legible Korean typography):"
      : "Write compelling Korean headline and bullets yourself and render them in the slide.",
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
