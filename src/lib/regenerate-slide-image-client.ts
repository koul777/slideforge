import { buildVisualSlideImagePrompt } from "@/lib/slide-image-prompts";
import type {
  DeckFormat,
  DeckRenderMode,
  GeneratedSlide,
  ThemeId,
  Tone,
  VisualStyle,
} from "@/types";

interface RegenerateSlideImageOptions {
  slide: GeneratedSlide;
  deckTitle: string;
  visualStyle: VisualStyle;
  theme: ThemeId;
  deckFormat: DeckFormat;
  deckRenderMode?: DeckRenderMode;
  imageInstruction?: string;
  stylePrompt?: string;
  purpose?: string;
  tone?: Tone;
  content?: string;
}

export async function regenerateSlideImageOnly(
  options: RegenerateSlideImageOptions,
): Promise<GeneratedSlide> {
  const deckRenderMode = options.deckRenderMode ?? "image-deck";

  // 사용자가 편집한 프롬프트가 있으면 그대로 사용, 없으면 슬라이드 데이터로 조립
  let imagePrompt =
    options.slide.imagePrompt?.trim() ||
    buildVisualSlideImagePrompt(options.slide, {
      theme: options.theme,
      visualStyle: options.visualStyle,
      deckFormat: options.deckFormat,
      deckTitle: options.deckTitle,
      stylePrompt: options.stylePrompt,
      purpose: options.purpose,
      tone: options.tone,
      content: options.content,
    });

  if (options.imageInstruction?.trim()) {
    imagePrompt = `${imagePrompt}\n\nAdditional visual direction: ${options.imageInstruction.trim()}`;
  }

  const slideForImage: GeneratedSlide = {
    ...options.slide,
    imagePrompt,
    imageData: undefined,
  };

  const imageResponse = await fetch("/api/generate-images", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slides: [slideForImage],
      visualStyle: options.visualStyle,
      theme: options.theme,
      deckFormat: options.deckFormat,
      deckRenderMode,
      deckTitle: options.deckTitle,
      stylePrompt: options.stylePrompt,
      purpose: options.purpose,
      tone: options.tone,
      content: options.content,
    }),
  });

  const imageData = (await imageResponse.json()) as {
    slides?: GeneratedSlide[];
    error?: string;
  };

  if (!imageResponse.ok || !imageData.slides?.[0]?.imageData) {
    throw new Error(imageData.error || "이 슬라이드 이미지 재생성에 실패했습니다.");
  }

  return {
    ...options.slide,
    ...imageData.slides[0],
    imagePrompt,
    imageData: imageData.slides[0].imageData,
  };
}
