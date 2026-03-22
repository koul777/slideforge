"use client";

import { create } from "zustand";

import type {
  FontOption,
  GeneratedSlide,
  InputMode,
  SlideStep,
  SlideWizardData,
  ThemeId,
  Tone,
} from "@/types";

interface SlideStore extends SlideWizardData {
  setCurrentStep: (step: SlideStep) => void;
  nextStep: () => void;
  previousStep: () => void;
  setInputMode: (inputMode: InputMode) => void;
  setTitle: (title: string) => void;
  setPurpose: (purpose: string) => void;
  setTone: (tone: Tone) => void;
  setSlideCount: (slideCount: number) => void;
  setContent: (content: string) => void;
  setTheme: (theme: ThemeId) => void;
  setFont: (font: FontOption) => void;
  setSlides: (slides: GeneratedSlide[]) => void;
  setSelectedSlideIndex: (index: number) => void;
  setIsGenerating: (value: boolean) => void;
  updateSlide: (
    slideId: string,
    updates: Partial<Pick<GeneratedSlide, "title" | "subtitle" | "bullets" | "notes" | "type">>,
  ) => void;
  deleteSlide: (slideId: string) => void;
  reorderSlides: (activeId: string, overId: string) => void;
  reset: () => void;
}

const initialState: SlideWizardData = {
  currentStep: 1,
  inputMode: "ai-generate",
  title: "",
  purpose: "",
  tone: "business",
  slideCount: 10,
  content: "",
  theme: "modern-dark",
  font: "Pretendard",
  slides: [],
  selectedSlideIndex: 0,
  isGenerating: false,
};

function resequenceSlides(slides: GeneratedSlide[]) {
  return slides.map((slide, index) => ({
    ...slide,
    slideNumber: index + 1,
  }));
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

export const useSlideStore = create<SlideStore>()((set) => ({
  ...initialState,
  setCurrentStep: (step) => set({ currentStep: step }),
  nextStep: () =>
    set((state) => ({
      currentStep: Math.min(state.currentStep + 1, 4) as SlideStep,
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
  setTheme: (theme) => set({ theme }),
  setFont: (font) => set({ font }),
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
  reset: () => set(initialState),
}));
