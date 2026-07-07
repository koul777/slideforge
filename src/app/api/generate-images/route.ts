import { NextResponse } from "next/server";



import { extractSlideTextFromImage } from "@/lib/extract-slide-text-from-image";

import {

  getArtDirection,

  getImageModel,

  getImageQuality,

  getImageSize,

  isImageGenerationEnabled,

} from "@/lib/openai-models";

import { appendImageQualityFooter } from "@/lib/slide-design-direction";
import { buildVisualSlideImagePrompt } from "@/lib/slide-image-prompts";

import type {

  DeckFormat,

  DeckRenderMode,

  GeneratedSlide,

  ThemeId,

  Tone,

  VisualStyle,

} from "@/types";



export const runtime = "nodejs";

export const dynamic = "force-dynamic";



const CONCURRENCY = 2;



interface GenerateImagesRequest {

  slides: GeneratedSlide[];

  visualStyle?: VisualStyle;

  theme?: ThemeId;

  deckFormat?: DeckFormat;

  deckRenderMode?: DeckRenderMode;

  deckTitle?: string;

  stylePrompt?: string;

  purpose?: string;

  tone?: Tone;

  content?: string;

  designSystem?: string;

}



interface SlideImageOutcome {

  slideId: string;

  slideNumber: number;

  imageData: string | null;

  extractedText?: Awaited<ReturnType<typeof extractSlideTextFromImage>>;

  error?: string;

}



function isValidBody(body: unknown): body is GenerateImagesRequest {

  return (

    Boolean(body) &&

    typeof body === "object" &&

    Array.isArray((body as GenerateImagesRequest).slides)

  );

}



function buildPromptContext(body: GenerateImagesRequest, totalSlides: number) {

  return {

    theme: body.theme ?? "corporate-navy",

    visualStyle: body.visualStyle ?? "professional",

    deckFormat: body.deckFormat ?? "presenter",

    deckTitle: body.deckTitle ?? "Presentation",

    stylePrompt: body.stylePrompt?.trim(),

    purpose: body.purpose,

    tone: body.tone,

    content: body.content,

    designSystem: body.designSystem,

    totalSlides,

  };

}



async function generateImage(

  apiKey: string,

  prompt: string,

  visualStyle: VisualStyle,

  theme: ThemeId | undefined,

  deckRenderMode: DeckRenderMode,

): Promise<string | null> {

  // GPT가 작성한 designSystem 포함 프롬프트에는 기본 art direction을 중복 적용하지 않음
  const hasOwnDesignSystem = prompt.startsWith("[DECK DESIGN SYSTEM");
  const fullPrompt = appendImageQualityFooter(
    hasOwnDesignSystem
      ? prompt
      : `${getArtDirection(visualStyle, theme, deckRenderMode)} ${prompt}`,
  );



  const response = await fetch("https://api.openai.com/v1/images/generations", {

    method: "POST",

    headers: {

      "Content-Type": "application/json",

      Authorization: `Bearer ${apiKey}`,

    },

    body: JSON.stringify({

      model: getImageModel(),

      prompt: fullPrompt,

      n: 1,

      size: getImageSize(deckRenderMode),

      quality: getImageQuality(deckRenderMode),

    }),

    cache: "no-store",

  });



  if (!response.ok) {

    const detail = await response.text();

    console.error("Image generation failed:", detail);

    return null;

  }



  const data = (await response.json()) as {

    data?: Array<{ b64_json?: string }>;

  };



  const b64 = data.data?.[0]?.b64_json;



  if (!b64) {

    return null;

  }



  return `data:image/png;base64,${b64}`;

}



async function mapWithConcurrency<T, R>(

  items: T[],

  limit: number,

  worker: (item: T) => Promise<R>,

): Promise<R[]> {

  const results: R[] = new Array(items.length);

  let index = 0;



  async function runWorker() {

    while (index < items.length) {

      const current = index;

      index += 1;

      results[current] = await worker(items[current]);

    }

  }



  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => runWorker()));



  return results;

}



function resolveSlidesForImageGeneration(body: GenerateImagesRequest) {

  const deckRenderMode = body.deckRenderMode ?? "editable";

  const promptContext = buildPromptContext(body, body.slides.length);



  if (deckRenderMode === "image-deck") {

    return body.slides

      .filter((slide) => !slide.imageData)

      .map((slide) => ({

        ...slide,

        imagePrompt: buildVisualSlideImagePrompt(slide, promptContext),

      }));

  }



  return body.slides.filter((slide) => slide.imagePrompt?.trim() && !slide.imageData);

}



function applyExtractedText(slide: GeneratedSlide, extracted: NonNullable<SlideImageOutcome["extractedText"]>) {

  return {

    ...slide,

    title: extracted.title || slide.title,

    subtitle: extracted.subtitle || slide.subtitle,

    bullets: extracted.bullets.length > 0 ? extracted.bullets : slide.bullets,

  };

}



export async function POST(request: Request) {

  const apiKey = process.env.OPENAI_API_KEY;



  if (!apiKey) {

    return NextResponse.json({ error: "OPENAI_API_KEY가 설정되지 않았습니다." }, { status: 500 });

  }



  if (!isImageGenerationEnabled()) {

    return NextResponse.json({ slides: [], skipped: true, reason: "image_generation_disabled" });

  }



  let body: GenerateImagesRequest;



  try {

    const json = await request.json();



    if (!isValidBody(json)) {

      return NextResponse.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });

    }



    body = json;

  } catch {

    return NextResponse.json({ error: "JSON 요청을 읽지 못했습니다." }, { status: 400 });

  }



  const visualStyle = body.visualStyle ?? "professional";

  const theme = body.theme;

  const deckRenderMode = body.deckRenderMode ?? "editable";

  const extractTextFromImage = deckRenderMode === "image-deck";



  const slidesNeedingImages = resolveSlidesForImageGeneration(body);



  const imageMap = new Map<string, string>();

  const textMap = new Map<string, NonNullable<SlideImageOutcome["extractedText"]>>();

  const errors: string[] = [];



  const outcomes = await mapWithConcurrency(slidesNeedingImages, CONCURRENCY, async (slide) => {

    const prompt = slide.imagePrompt!.trim();



    try {

      const imageData = await generateImage(apiKey, prompt, visualStyle, theme, deckRenderMode);



      if (!imageData) {

        return { slideId: slide.id, slideNumber: slide.slideNumber, imageData: null };

      }



      let extractedText: SlideImageOutcome["extractedText"];



      if (extractTextFromImage) {

        extractedText = await extractSlideTextFromImage(apiKey, imageData);

      }



      return { slideId: slide.id, slideNumber: slide.slideNumber, imageData, extractedText };

    } catch (error) {

      const message = error instanceof Error ? error.message : "unknown";

      return { slideId: slide.id, slideNumber: slide.slideNumber, imageData: null, error: message };

    }

  });



  for (const outcome of outcomes) {

    if (outcome.imageData) {

      imageMap.set(outcome.slideId, outcome.imageData);



      if (outcome.extractedText?.title) {

        textMap.set(outcome.slideId, outcome.extractedText);

      }

    } else {

      errors.push(

        `슬라이드 ${outcome.slideNumber}: ${outcome.error ? outcome.error : "이미지 생성 실패"}`,

      );

    }

  }



  const updatedSlides = body.slides.map((slide): GeneratedSlide => {
    const imageData = imageMap.get(slide.id);

    if (!imageData) {
      return slide;
    }

    const withImage: GeneratedSlide = { ...slide, imageData };
    const extracted = textMap.get(slide.id);

    if (extracted) {
      return applyExtractedText(withImage, extracted);
    }

    return withImage;
  });



  return NextResponse.json({

    slides: updatedSlides,

    generated: imageMap.size,

    textExtracted: textMap.size,

    total: slidesNeedingImages.length,

    model: getImageModel(),

    deckRenderMode,

    errors: errors.length > 0 ? errors : undefined,

  });

}


