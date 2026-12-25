import { normalizeWizardStep } from "@/lib/wizard-steps";
import type {
  AIProvider,
  ChartSpec,
  DeckFormat,
  DeckRenderMode,
  FontOption,
  GeneratedSlide,
  GenerationMode,
  InputMode,
  KpiCard,
  OutlineSlide,
  SlideType,
  SlideWizardData,
  ThemeId,
  Tone,
  VisualStyle,
} from "@/types";

export const PROJECT_FILE_VERSION = 1 as const;

export interface SlideForgeProjectFile {
  version: typeof PROJECT_FILE_VERSION;
  app: "SlideForge";
  savedAt: string;
  includeImages: boolean;
  data: Pick<
    SlideWizardData,
    | "currentStep"
    | "aiProvider"
    | "inputMode"
    | "title"
    | "purpose"
    | "tone"
    | "slideCount"
    | "content"
    | "sourceUrl"
    | "theme"
    | "brandPresetId"
    | "font"
    | "deckFormat"
    | "visualStyle"
    | "generationMode"
    | "deckRenderMode"
    | "stylePrompt"
    | "outline"
    | "outlineApproved"
    | "slides"
    | "selectedSlideIndex"
  >;
}

const DEFAULT_PROJECT_DATA: SlideForgeProjectFile["data"] = {
  currentStep: 1,
  aiProvider: "codex",
  inputMode: "ai-generate",
  title: "",
  purpose: "",
  tone: "business",
  slideCount: 10,
  content: "",
  sourceUrl: "",
  theme: "clean-white",
  brandPresetId: null,
  font: "Pretendard",
  deckFormat: "presenter",
  visualStyle: "professional",
  generationMode: "guide",
  deckRenderMode: "editable",
  stylePrompt: "",
  outline: [],
  outlineApproved: false,
  slides: [],
  selectedSlideIndex: 0,
};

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asBoolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function asNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asOneOf<T extends string>(value: unknown, choices: readonly T[], fallback: T): T {
  return typeof value === "string" && choices.includes(value as T) ? (value as T) : fallback;
}

function sanitizeSlideCount(value: unknown) {
  return Math.min(30, Math.max(2, Math.round(asNumber(value, DEFAULT_PROJECT_DATA.slideCount))));
}

function sanitizeStringArray(value: unknown, limit = 16, maxChars = 2000) {
  return Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().slice(0, maxChars))
        .filter(Boolean)
        .slice(0, limit)
    : [];
}

function sanitizeChart(value: unknown): ChartSpec | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const { labels, values } = value;

  if (!Array.isArray(labels) || !Array.isArray(values)) {
    return undefined;
  }

  // 이름과 값을 먼저 짝지은 뒤 거른다. 따로 거르면 값이 다른 이름 밑으로 밀린다.
  const points = labels
    .map((label, index) => ({ label: asString(label).trim().slice(0, 500), value: values[index] }))
    .filter((point): point is { label: string; value: number } =>
      point.label.length > 0 && typeof point.value === "number" && Number.isFinite(point.value))
    .slice(0, 50);

  if (points.length === 0) {
    return undefined;
  }

  return {
    chartType: asOneOf(value.chartType, ["bar", "line", "pie", "doughnut"] as const, "bar"),
    labels: points.map((point) => point.label),
    values: points.map((point) => point.value),
    unit: typeof value.unit === "string" ? value.unit.slice(0, 50) : undefined,
  };
}

function sanitizeKpiCards(value: unknown): KpiCard[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const cards = value
    .filter(isRecord)
    .map((card) => ({
      value: asString(card.value).trim().slice(0, 200),
      label: asString(card.label).trim().slice(0, 500),
      description: asString(card.description).trim().slice(0, 2000) || undefined,
    }))
    .filter((card) => card.value || card.label)
    .slice(0, 20);

  return cards.length > 0 ? cards : undefined;
}

function sanitizeOutline(value: unknown): OutlineSlide[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(isRecord)
    .map((item, index) => ({
      slideNumber: index + 1,
      type: asOneOf(item.type, SLIDE_TYPES, "content"),
      title: (asString(item.title, `슬라이드 ${index + 1}`).trim() || `슬라이드 ${index + 1}`).slice(0, 500),
      summary: asString(item.summary).trim().slice(0, 4000),
    }))
    .slice(0, 30);
}

export function buildProjectFile(
  state: SlideWizardData,
  options?: { includeImages?: boolean },
): SlideForgeProjectFile {
  const includeImages = options?.includeImages ?? false;

  return {
    version: PROJECT_FILE_VERSION,
    app: "SlideForge",
    savedAt: new Date().toISOString(),
    includeImages,
    data: {
      currentStep: state.currentStep,
      aiProvider: state.aiProvider,
      inputMode: state.inputMode,
      title: state.title,
      purpose: state.purpose,
      tone: state.tone,
      slideCount: state.slideCount,
      content: state.content,
      sourceUrl: state.sourceUrl,
      theme: state.theme,
      brandPresetId: state.brandPresetId,
      font: state.font,
      deckFormat: state.deckFormat,
      visualStyle: state.visualStyle,
      generationMode: state.generationMode,
      deckRenderMode: state.deckRenderMode,
      stylePrompt: state.stylePrompt,
      outline: state.outline,
      outlineApproved: state.outlineApproved,
      selectedSlideIndex: state.selectedSlideIndex,
      slides: state.slides.map((slide) => ({
        ...slide,
        imageData: includeImages ? slide.imageData : undefined,
      })),
    },
  };
}

export function parseProjectFile(text: string): SlideForgeProjectFile {
  let json: unknown;

  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("파일이 중간에 끊겼거나 프로젝트 파일이 아니어서 읽지 못했습니다. 지금 작업은 그대로 두었습니다.");
  }

  if (!isRecord(json)) {
    throw new Error("프로젝트 파일 형식이 올바르지 않습니다.");
  }

  const file = json as unknown as SlideForgeProjectFile;

  if (file.app !== "SlideForge" || file.version !== PROJECT_FILE_VERSION) {
    throw new Error("SlideForge 프로젝트 파일이 아닙니다.");
  }

  if (!isRecord(file.data)) {
    throw new Error("프로젝트 데이터가 손상되었습니다.");
  }

  const data = file.data as Partial<SlideForgeProjectFile["data"]>;
  const slides = sanitizeImportedSlides(Array.isArray(data.slides) ? data.slides : []);

  return {
    ...file,
    includeImages: Boolean(file.includeImages),
    data: {
      currentStep: normalizeWizardStep(asNumber(data.currentStep, DEFAULT_PROJECT_DATA.currentStep) as SlideWizardData["currentStep"]),
      aiProvider: asOneOf<AIProvider>(data.aiProvider, ["codex", "claude-code"] as const, "codex"),
      inputMode: asOneOf<InputMode>(data.inputMode, ["ai-generate", "direct-text"] as const, "ai-generate"),
      title: asString(data.title).slice(0, 300),
      purpose: asString(data.purpose).slice(0, 4000),
      tone: asOneOf<Tone>(data.tone, ["business", "casual", "academic", "minimal"] as const, "business"),
      slideCount: sanitizeSlideCount(data.slideCount),
      // 생성에 쓸 수 있는 길이(MAX_SOURCE_CHARS)보다 길어도 화면에서 줄일 수 있게 그대로 불러온다.
      content: asString(data.content).slice(0, 5_000_000),
      sourceUrl: asString(data.sourceUrl).slice(0, 2000),
      theme: asOneOf<ThemeId>(
        data.theme,
        [
          "modern-dark",
          "clean-white",
          "gradient-blue",
          "nature-green",
          "corporate-navy",
          "creative-coral",
        ] as const,
        "clean-white",
      ),
      brandPresetId: typeof data.brandPresetId === "string" ? data.brandPresetId.slice(0, 120) : null,
      font: asOneOf<FontOption>(data.font, ["Pretendard", "Noto Sans KR", "IBM Plex Sans KR"] as const, "Pretendard"),
      deckFormat: asOneOf<DeckFormat>(data.deckFormat, ["presenter", "detailed"] as const, "presenter"),
      visualStyle: asOneOf<VisualStyle>(
        data.visualStyle,
        ["professional", "creative", "bold-playful", "minimal"] as const,
        "professional",
      ),
      generationMode: asOneOf<GenerationMode>(data.generationMode, ["quick", "guide"] as const, "guide"),
      deckRenderMode: asOneOf<DeckRenderMode>(data.deckRenderMode, ["editable", "image-deck"] as const, "editable"),
      stylePrompt: asString(data.stylePrompt).slice(0, 10_000),
      outline: sanitizeOutline(data.outline),
      outlineApproved: asBoolean(data.outlineApproved),
      slides,
      selectedSlideIndex: Math.min(Math.max(0, Math.round(asNumber(data.selectedSlideIndex, 0))), Math.max(0, slides.length - 1)),
    },
  };
}

export function downloadProjectJson(project: SlideForgeProjectFile, baseName: string) {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeName = baseName.trim().replace(/[<>:"/\\|?*]/g, "") || "SlideForge";
  link.href = url;
  link.download = `${safeName}.slideforge.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export function sanitizeImportedSlides(slides: unknown[]): GeneratedSlide[] {
  return slides
    .filter(isRecord)
    .map((slide, index) => {
      const title = (asString(slide.title, `슬라이드 ${index + 1}`).trim() || `슬라이드 ${index + 1}`).slice(0, 500);
      const imageData = asString(slide.imageData);
      const sanitized: GeneratedSlide = {
        id: asString(slide.id, `imported-${index + 1}-${Date.now()}`).slice(0, 256),
        slideNumber: index + 1,
        type: asOneOf(slide.type, SLIDE_TYPES, "content"),
        title,
        subtitle: asString(slide.subtitle).trim().slice(0, 2000) || undefined,
        bullets: sanitizeStringArray(slide.bullets, 20, 2000),
        notes: asString(slide.notes).slice(0, 20_000),
        sourceRefs: sanitizeStringArray(slide.sourceRefs, 12, 1000),
        imagePrompt: asString(slide.imagePrompt).trim().slice(0, 30_000) || undefined,
        imageData: imageData.startsWith("data:image/") && imageData.length <= 12_000_000 ? imageData : undefined,
        textOverlayMode: asBoolean(slide.textOverlayMode) || undefined,
        chart: sanitizeChart(slide.chart),
        kpiCards: sanitizeKpiCards(slide.kpiCards),
      };

      return sanitized;
    });
}
