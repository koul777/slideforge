"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { sanitizeImportedSlides, type SlideForgeProjectFile } from "@/lib/project-file";
import { normalizeWizardStep, WIZARD_MAX_STEP } from "@/lib/wizard-steps";
import type {
  AIProvider,
  DeckFormat,
  FontOption,
  GeneratedSlide,
  GenerationMode,
  DeckRenderMode,
  InputMode,
  OutlineSlide,
  SlideStep,
  SlideWizardData,
  ThemeId,
  Tone,
  VisualStyle,
} from "@/types";

interface SlideStore extends SlideWizardData {
  setAIProvider: (aiProvider: AIProvider) => void;
  setCurrentStep: (step: SlideStep) => void;
  nextStep: () => void;
  previousStep: () => void;
  setInputMode: (inputMode: InputMode) => void;
  setTitle: (title: string) => void;
  setPurpose: (purpose: string) => void;
  setTone: (tone: Tone) => void;
  setSlideCount: (slideCount: number) => void;
  setContent: (content: string) => void;
  setSourceUrl: (sourceUrl: string) => void;
  setTheme: (theme: ThemeId) => void;
  setBrandPresetId: (brandPresetId: string | null) => void;
  applyBrandPreset: (preset: {
    id: string;
    theme: ThemeId;
    visualStyle: VisualStyle;
    stylePrompt: string;
    fontHint?: FontOption;
  }) => void;
  duplicateSlide: (slideId: string) => void;
  addBlankSlide: (afterSlideId?: string) => void;
  setFont: (font: FontOption) => void;
  setDeckFormat: (deckFormat: DeckFormat) => void;
  setVisualStyle: (visualStyle: VisualStyle) => void;
  setGenerationMode: (generationMode: GenerationMode) => void;
  setDeckRenderMode: (deckRenderMode: DeckRenderMode) => void;
  setStylePrompt: (stylePrompt: string) => void;
  setOutline: (outline: OutlineSlide[]) => void;
  setOutlineApproved: (approved: boolean) => void;
  clearOutline: () => void;
  setSlides: (slides: GeneratedSlide[]) => void;
  setSelectedSlideIndex: (index: number) => void;
  setIsGenerating: (value: boolean) => void;
  updateSlide: (
    slideId: string,
    updates: Partial<Omit<GeneratedSlide, "id" | "slideNumber">>,
  ) => void;
  replaceSlide: (slide: GeneratedSlide) => void;
  mergeSlideImages: (images: Map<string, string>) => void;
  deleteSlide: (slideId: string) => void;
  reorderSlides: (activeId: string, overId: string) => void;
  importProject: (data: SlideForgeProjectFile["data"]) => void;
  reset: () => void;
}

const PERSIST_KEY = "slideforge-wizard-v3";

function clearLegacyPersistentStorage() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(PERSIST_KEY);
  } catch {
    // Storage may be blocked in private or embedded browser contexts.
  }
}

const initialState: SlideWizardData = {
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
  isGenerating: false,
};

clearLegacyPersistentStorage();

function resequenceSlides(slides: GeneratedSlide[]) {
  // 번호가 그대로면 같은 객체를 돌려주어, 한 장을 고칠 때 나머지 미리보기를 다시 그리지 않게 한다.
  return slides.map((slide, index) =>
    slide.slideNumber === index + 1 ? slide : { ...slide, slideNumber: index + 1 },
  );
}

function clampIndex(index: number, length: number) {
  if (length <= 0) {
    return 0;
  }

  return Math.min(Math.max(index, 0), length - 1);
}

function moveItem<T>(items: T[], fromIndex: number, toIndex: number) {
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export const useSlideStore = create<SlideStore>()(
  persist(
    (set) => ({
      ...initialState,
      setAIProvider: (aiProvider) => set({ aiProvider }),
      setCurrentStep: (step) => set({ currentStep: step }),
      nextStep: () =>
        set((state) => ({
          currentStep: Math.min(state.currentStep + 1, WIZARD_MAX_STEP) as SlideStep,
        })),
      previousStep: () =>
        set((state) => ({
          currentStep: Math.max(state.currentStep - 1, 1) as SlideStep,
        })),
      setInputMode: (inputMode) => set({ inputMode }),
      setTitle: (title) => set({ title }),
      setPurpose: (purpose) => set({ purpose }),
      setTone: (tone) => set({ tone }),
      setSlideCount: (slideCount) => set({ slideCount }),
      setContent: (content) => set({ content }),
      setSourceUrl: (sourceUrl) => set({ sourceUrl }),
      setTheme: (theme) => set({ theme }),
      setBrandPresetId: (brandPresetId) => set({ brandPresetId }),
      applyBrandPreset: (preset) =>
        set({
          brandPresetId: preset.id,
          theme: preset.theme,
          visualStyle: preset.visualStyle,
          stylePrompt: preset.stylePrompt,
          ...(preset.fontHint ? { font: preset.fontHint } : {}),
        }),
      setFont: (font) => set({ font }),
      setDeckFormat: (deckFormat) => set({ deckFormat, outlineApproved: false, outline: [] }),
      setVisualStyle: (visualStyle) => set({ visualStyle }),
      setGenerationMode: (generationMode) =>
        set({ generationMode, outlineApproved: false, outline: [] }),
      setDeckRenderMode: (deckRenderMode) =>
        set({ deckRenderMode, outlineApproved: false, outline: [] }),
      setStylePrompt: (stylePrompt) => set({ stylePrompt }),
      setOutline: (outline) => set({ outline, outlineApproved: false }),
      setOutlineApproved: (outlineApproved) => set({ outlineApproved }),
      clearOutline: () => set({ outline: [], outlineApproved: false }),
      setSlides: (slides) =>
        set(() => {
          const nextSlides = resequenceSlides(slides);

          return {
            slides: nextSlides,
            selectedSlideIndex: nextSlides.length > 0 ? 0 : 0,
          };
        }),
      setSelectedSlideIndex: (index) =>
        set((state) => ({
          selectedSlideIndex: clampIndex(index, state.slides.length),
        })),
      setIsGenerating: (value) => set({ isGenerating: value }),
      updateSlide: (slideId, updates) =>
        set((state) => ({
          slides: resequenceSlides(
            state.slides.map((slide) =>
              slide.id === slideId
                ? {
                    ...slide,
                    ...updates,
                    bullets: updates.bullets ?? slide.bullets,
                  }
                : slide,
            ),
          ),
        })),
      replaceSlide: (slide) =>
        set((state) => ({
          slides: resequenceSlides(
            state.slides.map((item) => (item.id === slide.id ? slide : item)),
          ),
        })),
      mergeSlideImages: (images) =>
        set((state) => ({
          slides: state.slides.map((slide) =>
            !slide.imageData && images.has(slide.id) ? { ...slide, imageData: images.get(slide.id) } : slide,
          ),
        })),
      deleteSlide: (slideId) =>
        set((state) => {
          const deleteIndex = state.slides.findIndex((slide) => slide.id === slideId);
          const nextSlides = resequenceSlides(state.slides.filter((slide) => slide.id !== slideId));

          return {
            slides: nextSlides,
            selectedSlideIndex: clampIndex(
              deleteIndex >= 0 && deleteIndex <= state.selectedSlideIndex
                ? state.selectedSlideIndex - 1
                : state.selectedSlideIndex,
              nextSlides.length,
            ),
          };
        }),
      reorderSlides: (activeId, overId) =>
        set((state) => {
          if (activeId === overId) {
            return state;
          }

          const oldIndex = state.slides.findIndex((slide) => slide.id === activeId);
          const newIndex = state.slides.findIndex((slide) => slide.id === overId);

          if (oldIndex < 0 || newIndex < 0) {
            return state;
          }

          const nextSlides = resequenceSlides(moveItem(state.slides, oldIndex, newIndex));

          let nextSelectedIndex = state.selectedSlideIndex;

          if (state.selectedSlideIndex === oldIndex) {
            nextSelectedIndex = newIndex;
          } else if (oldIndex < state.selectedSlideIndex && newIndex >= state.selectedSlideIndex) {
            nextSelectedIndex = state.selectedSlideIndex - 1;
          } else if (oldIndex > state.selectedSlideIndex && newIndex <= state.selectedSlideIndex) {
            nextSelectedIndex = state.selectedSlideIndex + 1;
          }

          return {
            slides: nextSlides,
            selectedSlideIndex: clampIndex(nextSelectedIndex, nextSlides.length),
          };
        }),
      duplicateSlide: (slideId) =>
        set((state) => {
          const index = state.slides.findIndex((slide) => slide.id === slideId);

          if (index < 0) {
            return state;
          }

          const source = state.slides[index];
          const copy: GeneratedSlide = {
            ...source,
            id: `${source.id}-copy-${Date.now()}`,
            imageData: source.imageData,
            bullets: [...source.bullets],
            kpiCards: source.kpiCards?.map((card) => ({ ...card })),
            chart: source.chart
              ? {
                  ...source.chart,
                  labels: [...source.chart.labels],
                  values: [...source.chart.values],
                }
              : undefined,
          };

          const nextSlides = resequenceSlides([
            ...state.slides.slice(0, index + 1),
            copy,
            ...state.slides.slice(index + 1),
          ]);

          return {
            slides: nextSlides,
            selectedSlideIndex: index + 1,
          };
        }),
      addBlankSlide: (afterSlideId) =>
        set((state) => {
          const blank: GeneratedSlide = {
            id: `blank-${Date.now()}`,
            slideNumber: 1,
            type: "content",
            title: "새 슬라이드 제목을 입력하세요",
            bullets: ["핵심 포인트 1", "핵심 포인트 2"],
            notes: "",
          };

          if (!afterSlideId || state.slides.length === 0) {
            const nextSlides = resequenceSlides([...state.slides, blank]);

            return {
              slides: nextSlides,
              selectedSlideIndex: nextSlides.length - 1,
            };
          }

          const index = state.slides.findIndex((slide) => slide.id === afterSlideId);

          if (index < 0) {
            const nextSlides = resequenceSlides([...state.slides, blank]);

            return {
              slides: nextSlides,
              selectedSlideIndex: nextSlides.length - 1,
            };
          }

          const nextSlides = resequenceSlides([
            ...state.slides.slice(0, index + 1),
            blank,
            ...state.slides.slice(index + 1),
          ]);

          return {
            slides: nextSlides,
            selectedSlideIndex: index + 1,
          };
        }),
      reset: () => set(initialState),
      importProject: (data) =>
        set((state) => ({
          ...state,
          currentStep: normalizeWizardStep(
            data.currentStep ?? (data.slides.length > 0 ? 3 : state.currentStep),
          ),
          aiProvider: data.aiProvider === "claude-code" ? "claude-code" : "codex",
          inputMode: data.inputMode,
          title: data.title,
          purpose: data.purpose,
          tone: data.tone,
          slideCount: data.slideCount,
          content: data.content,
          sourceUrl: data.sourceUrl ?? "",
          theme: data.theme,
          brandPresetId: data.brandPresetId ?? null,
          font: data.font,
          deckFormat: data.deckFormat,
          visualStyle: data.visualStyle,
          generationMode: data.generationMode,
          deckRenderMode: data.deckRenderMode ?? "editable",
          stylePrompt: data.stylePrompt,
          outline: data.outline ?? [],
          // 슬라이드까지 만든 파일이면 그 아웃라인은 이미 승인한 것으로 본다.
          outlineApproved: (data.slides.length > 0 && (data.outline?.length ?? 0) > 0) || (data.outlineApproved ?? false),
          slides: sanitizeImportedSlides(data.slides),
          selectedSlideIndex: clampIndex(data.selectedSlideIndex ?? 0, data.slides.length),
        })),
    }),
    {
      name: PERSIST_KEY,
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        currentStep: normalizeWizardStep(state.currentStep),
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
        slides: state.slides.map((slide) => ({
          ...slide,
          imageData: undefined,
        })),
        selectedSlideIndex: state.selectedSlideIndex,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) {
          return;
        }

        state.aiProvider = state.aiProvider === "claude-code" ? "claude-code" : "codex";
        state.deckRenderMode = state.deckRenderMode === "image-deck" ? "image-deck" : "editable";
        state.currentStep = normalizeWizardStep(state.currentStep);
      },
    },
  ),
);
