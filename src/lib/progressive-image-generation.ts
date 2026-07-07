import type {
  DeckFormat,
  DeckRenderMode,
  GeneratedSlide,
  ThemeId,
  Tone,
  VisualStyle,
} from "@/types";

interface ProgressiveImageOptions {
  slides: GeneratedSlide[];
  deckTitle: string;
  visualStyle: VisualStyle;
  theme: ThemeId;
  deckFormat: DeckFormat;
  deckRenderMode: DeckRenderMode;
  stylePrompt?: string;
  purpose?: string;
  tone?: Tone;
  content?: string;
  designSystem?: string;
  /** 동시에 생성할 이미지 수 (기본 3) */
  concurrency?: number;
  /** 슬라이드 한 장의 이미지가 완성될 때마다 호출 — 즉시 화면에 반영 */
  onSlideDone: (updated: GeneratedSlide) => void;
  onProgress?: (done: number, total: number) => void;
}

interface ProgressiveImageResult {
  total: number;
  succeeded: number;
  failed: number;
  errors: string[];
}

/**
 * 슬라이드별로 이미지 생성 요청을 병렬(워커 풀)로 보내고,
 * 완성되는 순서대로 onSlideDone 콜백으로 넘겨 화면에 바로 표시할 수 있게 한다.
 */
export async function generateSlideImagesProgressively(
  options: ProgressiveImageOptions,
): Promise<ProgressiveImageResult> {
  const concurrency = Math.max(1, options.concurrency ?? 3);

  const targets = options.slides.filter((slide) =>
    options.deckRenderMode === "image-deck" ? true : Boolean(slide.imagePrompt?.trim()),
  );

  const result: ProgressiveImageResult = {
    total: targets.length,
    succeeded: 0,
    failed: 0,
    errors: [],
  };

  if (targets.length === 0) {
    return result;
  }

  let cursor = 0;
  let done = 0;

  const generateOne = async (slide: GeneratedSlide) => {
    const response = await fetch("/api/generate-images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slides: [
          {
            ...slide,
            imageData: undefined,
            imagePrompt: slide.imagePrompt,
          },
        ],
        visualStyle: options.visualStyle,
        theme: options.theme,
        deckFormat: options.deckFormat,
        deckRenderMode: options.deckRenderMode,
        deckTitle: options.deckTitle,
        stylePrompt: options.stylePrompt,
        purpose: options.purpose,
        tone: options.tone,
        content: options.content,
        designSystem: options.designSystem,
      }),
    });

    const data = (await response.json()) as {
      slides?: GeneratedSlide[];
      error?: string;
    };

    if (!response.ok || !data.slides?.[0]?.imageData) {
      throw new Error(data.error || `슬라이드 ${slide.slideNumber} 이미지 생성 실패`);
    }

    const updated: GeneratedSlide = {
      ...slide,
      ...data.slides[0],
      imageData: data.slides[0].imageData,
      imagePrompt: data.slides[0].imagePrompt ?? slide.imagePrompt,
    };

    options.onSlideDone(updated);
  };

  const runWorker = async () => {
    while (cursor < targets.length) {
      const slide = targets[cursor];
      cursor += 1;

      try {
        await generateOne(slide);
        result.succeeded += 1;
      } catch (error) {
        result.failed += 1;
        result.errors.push(
          error instanceof Error ? error.message : `슬라이드 ${slide.slideNumber} 생성 실패`,
        );
      }

      done += 1;
      options.onProgress?.(done, targets.length);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, targets.length) }, () => runWorker()),
  );

  return result;
}
