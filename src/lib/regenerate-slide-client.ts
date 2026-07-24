import type { AIProvider, DeckFormat, DeckRenderMode, GeneratedSlide, SlideType, Tone, VisualStyle, ThemeId } from "@/types";

interface RegenerateSlideOptions {
  aiProvider: AIProvider;
  slide: GeneratedSlide;
  deckTitle: string;
  purpose: string;
  tone: Tone;
  instruction?: string;
  preferredLayoutType?: SlideType;
  visualStyle?: VisualStyle;
  theme?: ThemeId;
  deckFormat?: DeckFormat;
  deckRenderMode?: DeckRenderMode;
  stylePrompt?: string;
  content?: string;
}

function stripImageData(slide: GeneratedSlide): GeneratedSlide {
  return {
    ...slide,
    imageData: undefined,
  };
}

export async function regenerateSlideWithImages(options: RegenerateSlideOptions): Promise<GeneratedSlide> {
  const textResponse = await fetch("/api/regenerate-slide", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...options,
      slide: stripImageData(options.slide),
    }),
  });

  const textData = (await textResponse.json()) as { slide?: GeneratedSlide; error?: string };

  if (!textResponse.ok || !textData.slide) {
    throw new Error(textData.error || "슬라이드 재생성 실패");
  }

  let slide = textData.slide;

  if (!slide.imagePrompt?.trim()) {
    return slide;
  }

  const imageResponse = await fetch("/api/generate-images", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slides: [slide],
      visualStyle: options.visualStyle,
      theme: options.theme,
      deckFormat: options.deckFormat,
      deckRenderMode: options.deckRenderMode,
      deckTitle: options.deckTitle,
    }),
  });

  const imageData = (await imageResponse.json()) as { slides?: GeneratedSlide[] };

  if (imageResponse.ok && imageData.slides?.[0]) {
    slide = imageData.slides[0];
  }

  return slide;
}
