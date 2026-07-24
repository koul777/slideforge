import type { AISlide, ChartSpec, GeneratedSlide, KpiCard, SlideType } from "@/types";

interface NormalizeOptions {
  title: string;
  purpose: string;
  slideCount: number;
  content: string;
  /** AI 이미지 덱: 주제 힌트만, bullet 자동 채우기 안 함 */
  blueprintOnly?: boolean;
  /** 단일 슬라이드 재생성: 첫 장 title/마지막 summary 강제 규칙을 적용하지 않음 */
  singleSlide?: boolean;
}

function createSlideId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `slide-${crypto.randomUUID()}`;
  }

  return `slide-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeText(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() || fallback : fallback;
}

function stripLeadingMarker(value: string) {
  return value.replace(/^[-*•·▪︎▶▷\d\s.)]+/, "").trim();
}

const SLIDE_TYPES: SlideType[] = [
  "title",
  "content",
  "section",
  "comparison",
  "summary",
  "image_content",
  "chart",
  "kpi",
];

function normalizeSlideType(value: unknown, fallback: SlideType) {
  const normalized = normalizeText(value);
  return SLIDE_TYPES.includes(normalized as SlideType) ? (normalized as SlideType) : fallback;
}

function normalizeBullets(value: unknown, fallbackPool: string[]) {
  if (Array.isArray(value)) {
    const bullets = value
      .map((item) => normalizeText(item))
      .map(stripLeadingMarker)
      .filter(Boolean)
      .slice(0, 16);

    if (bullets.length > 0) {
      return bullets;
    }
  }

  return fallbackPool.slice(0, 8);
}

function normalizeChart(slide: AISlide | GeneratedSlide): ChartSpec | undefined {
  if ("chart" in slide && slide.chart && slide.chart.labels.length > 0) {
    return slide.chart;
  }

  const aiSlide = slide as AISlide;
  const chartType = aiSlide.chartType;

  if (!chartType || chartType === "none") {
    return undefined;
  }

  const labels = Array.isArray(aiSlide.chartLabels)
    ? aiSlide.chartLabels.map((label) => normalizeText(label)).filter(Boolean)
    : [];
  const values = Array.isArray(aiSlide.chartValues)
    ? aiSlide.chartValues.filter((value) => typeof value === "number" && Number.isFinite(value))
    : [];

  if (labels.length === 0 || values.length === 0) {
    return undefined;
  }

  const length = Math.min(labels.length, values.length);

  return {
    chartType: chartType as ChartSpec["chartType"],
    labels: labels.slice(0, length),
    values: values.slice(0, length),
  };
}

function normalizeKpiCards(slide: AISlide | GeneratedSlide): KpiCard[] | undefined {
  if ("kpiCards" in slide && Array.isArray(slide.kpiCards) && slide.kpiCards.length > 0) {
    return slide.kpiCards
      .map((card) => ({
        value: normalizeText(card.value),
        label: normalizeText(card.label),
        description: normalizeText(card.description),
      }))
      .filter((card) => card.value && card.label);
  }

  return undefined;
}

function normalizeImagePrompt(slide: AISlide | GeneratedSlide) {
  if ("imagePrompt" in slide && typeof slide.imagePrompt === "string") {
    const prompt = slide.imagePrompt.trim();
    return prompt || undefined;
  }

  return undefined;
}

function normalizeSourceRefs(slide: AISlide | GeneratedSlide) {
  const sourceRefs = "sourceRefs" in slide ? slide.sourceRefs : undefined;

  if (!Array.isArray(sourceRefs)) {
    return undefined;
  }

  const normalized = sourceRefs
    .map((item) => normalizeText(item))
    .filter(Boolean)
    .slice(0, 8);

  return normalized.length > 0 ? normalized : undefined;
}

function createBulletPool(title: string, content: string, purpose: string) {
  const source = [content, purpose, title].filter(Boolean).join("\n");
  const pool = source
    .split(/\n+/)
    .map((line) => stripLeadingMarker(line.replace(/\s+/g, " ").trim()))
    .flatMap((line) => line.split(/(?<=[.!?。！？])\s+/))
    .map((chunk) => chunk.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 32);

  if (pool.length > 0) {
    return pool;
  }

  return ["핵심 메시지를 요약해 슬라이드에 반영합니다."];
}

function createFallbackSlide(
  index: number,
  slideCount: number,
  title: string,
  purpose: string,
  bulletPool: string[],
): Omit<GeneratedSlide, "id"> {
  const isFirst = index === 0;
  const isLast = index === slideCount - 1;
  const bulletStart = Math.min(index * 3, Math.max(bulletPool.length - 3, 0));
  const fallbackBullets = bulletPool.slice(bulletStart, bulletStart + 6);

  if (isFirst) {
    return {
      slideNumber: 1,
      type: "title",
      title: title || "새 프레젠테이션",
      subtitle: purpose || "AI가 생성한 발표 개요",
      bullets: [],
      notes: `${title || "이 발표"}의 배경과 목적을 소개하고 전체 흐름을 안내합니다.`,
    };
  }

  if (isLast) {
    return {
      slideNumber: slideCount,
      type: "summary",
      title: "핵심 요약",
      subtitle: "마무리 정리",
      bullets: fallbackBullets.length > 0 ? fallbackBullets : bulletPool.slice(0, 6),
      notes: "핵심 포인트를 다시 정리하고 다음 액션이나 결론으로 연결합니다.",
    };
  }

  return {
    slideNumber: index + 1,
    type: index === 1 ? "section" : "content",
    title: index === 1 ? "핵심 내용" : `${title || "발표"} - 주요 포인트 ${index}`,
    subtitle: purpose || undefined,
    bullets: fallbackBullets,
    notes: "AI 응답이 목표 장수보다 적어 자동으로 보강된 슬라이드입니다.",
  };
}

function getMaxBulletCount(type: SlideType) {
  switch (type) {
    case "comparison":
      return 8;
    case "summary":
      return 5;
    case "content":
      return 6;
    case "image_content":
      return 5;
    case "chart":
    case "kpi":
      return 0;
    case "title":
    case "section":
    default:
      return 0;
  }
}

function chunkArray<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

function splitDenseSlides(slides: GeneratedSlide[]) {
  return slides.flatMap((slide) => {
    const maxBullets = getMaxBulletCount(slide.type);

    if (maxBullets === 0 || slide.bullets.length <= maxBullets) {
      return [slide];
    }

    const longBulletExists = slide.bullets.some((bullet) => bullet.length > 105);
    const chunkSize = longBulletExists ? Math.min(6, maxBullets) : maxBullets;
    const chunks = chunkArray(slide.bullets, chunkSize);

    return chunks.map((chunk, chunkIndex) => ({
      ...slide,
      type: chunkIndex === 0 ? slide.type : "content",
      title: chunkIndex === 0 ? slide.title : `${slide.title} (계속 ${chunkIndex + 1})`,
      subtitle: chunkIndex === 0 ? slide.subtitle : slide.subtitle || "세부 항목",
      bullets: chunk,
      notes:
        chunkIndex === 0
          ? slide.notes
          : `${slide.notes}\n\n이 슬라이드는 이전 슬라이드의 세부 내용을 이어서 보여줍니다.`,
    }));
  });
}

export function normalizeGeneratedSlides(
  slides: AISlide[] | GeneratedSlide[] | undefined,
  options: NormalizeOptions,
): GeneratedSlide[] {
  const bulletPool = createBulletPool(options.title, options.content, options.purpose);
  const targetCount = options.singleSlide ? 1 : Math.max(2, options.slideCount);
  const sourceSlides = Array.isArray(slides) ? slides : [];

  const sanitizedBase = sourceSlides
    .filter((slide): slide is AISlide | GeneratedSlide => Boolean(slide && typeof slide === "object" && !Array.isArray(slide)))
    .map((slide, index) => {
      const fallback = createFallbackSlide(index, targetCount, options.title, options.purpose, bulletPool);
      const type = normalizeSlideType(slide.type, fallback.type);
      const bullets = options.blueprintOnly
        ? normalizeBullets(slide.bullets, [])
        : normalizeBullets(slide.bullets, fallback.bullets);

      const imagePrompt = normalizeImagePrompt(slide);
      const sourceRefs = normalizeSourceRefs(slide);
      const chart = normalizeChart(slide);
      const kpiCards = normalizeKpiCards(slide);

      return {
        id: "id" in slide && typeof slide.id === "string" ? slide.id : createSlideId(),
        slideNumber: index + 1,
        type,
        title: normalizeText(slide.title, fallback.title),
        subtitle: normalizeText(slide.subtitle, fallback.subtitle),
        bullets,
        notes: normalizeText(slide.notes, fallback.notes),
        ...(sourceRefs ? { sourceRefs } : {}),
        ...(imagePrompt ? { imagePrompt } : {}),
        ...("imageData" in slide && slide.imageData ? { imageData: slide.imageData } : {}),
        ...(chart ? { chart } : {}),
        ...(kpiCards && kpiCards.length > 0 ? { kpiCards } : {}),
        ...("textOverlayMode" in slide && slide.textOverlayMode ? { textOverlayMode: true } : {}),
      } satisfies GeneratedSlide;
    });

  const sanitized = splitDenseSlides(sanitizedBase).slice(0, targetCount);

  while (sanitized.length < targetCount) {
    const fallback = createFallbackSlide(
      sanitized.length,
      targetCount,
      options.title,
      options.purpose,
      bulletPool,
    );

    sanitized.push({
      ...fallback,
      id: createSlideId(),
      bullets: fallback.bullets,
      subtitle: fallback.subtitle || "",
    });
  }

  return sanitized.map((slide, index) => {
    const isFirst = !options.singleSlide && index === 0;
    const isLast = !options.singleSlide && index === sanitized.length - 1;
    const fallback = createFallbackSlide(index, targetCount, options.title, options.purpose, bulletPool);
    const normalizedType = isFirst
      ? "title"
      : isLast
        ? "summary"
        : slide.type === "title" || slide.type === "summary"
          ? "content"
          : slide.type;
    const maxBullets = getMaxBulletCount(normalizedType);
    const fallbackBullets = fallback.bullets.length > 0 ? fallback.bullets : bulletPool.slice(0, 6);

    return {
      ...slide,
      slideNumber: index + 1,
      type: normalizedType,
      title:
        isFirst && !slide.title
          ? options.title || "새 프레젠테이션"
          : isLast && !slide.title
            ? "핵심 요약"
            : slide.title,
      subtitle:
        isFirst && !slide.subtitle
          ? options.purpose || "AI가 구조화한 발표 개요"
          : slide.subtitle || undefined,
      bullets:
        isFirst || options.blueprintOnly
          ? slide.bullets.slice(0, maxBullets)
          : slide.bullets.length > 0
            ? slide.bullets.slice(0, maxBullets)
            : fallbackBullets.slice(0, Math.max(1, maxBullets)),
      notes: slide.notes || fallback.notes,
    } satisfies GeneratedSlide;
  });
}
