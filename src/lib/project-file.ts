import type { GeneratedSlide, SlideWizardData } from "@/types";

export const PROJECT_FILE_VERSION = 1 as const;

export interface SlideForgeProjectFile {
  version: typeof PROJECT_FILE_VERSION;
  app: "SlideForge";
  savedAt: string;
  includeImages: boolean;
  data: Pick<
    SlideWizardData,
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

export function parseProjectFile(json: unknown): SlideForgeProjectFile {
  if (!json || typeof json !== "object") {
    throw new Error("프로젝트 파일 형식이 올바르지 않습니다.");
  }

  const file = json as SlideForgeProjectFile;

  if (file.app !== "SlideForge" || file.version !== PROJECT_FILE_VERSION) {
    throw new Error("SlideForge 프로젝트 파일이 아닙니다.");
  }

  if (!file.data || !Array.isArray(file.data.slides)) {
    throw new Error("프로젝트 데이터가 손상되었습니다.");
  }

  return file;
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

export function sanitizeImportedSlides(slides: GeneratedSlide[]) {
  return slides.map((slide, index) => ({
    ...slide,
    slideNumber: index + 1,
    bullets: Array.isArray(slide.bullets) ? slide.bullets : [],
    notes: typeof slide.notes === "string" ? slide.notes : "",
  }));
}
