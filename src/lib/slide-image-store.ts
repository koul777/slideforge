import { del, get, keys, set } from "idb-keyval";

import type { GeneratedSlide } from "@/types";

const KEY_PREFIX = "slideforge-slide-image:";

function imageKey(slideId: string) {
  return `${KEY_PREFIX}${slideId}`;
}

export async function saveSlideImage(slideId: string, imageData: string) {
  if (!imageData || typeof window === "undefined") {
    return;
  }

  await set(imageKey(slideId), imageData);
}

export async function loadSlideImage(slideId: string) {
  if (typeof window === "undefined") {
    return undefined;
  }

  const value = await get<string>(imageKey(slideId));

  return typeof value === "string" ? value : undefined;
}

export async function removeSlideImage(slideId: string) {
  if (typeof window === "undefined") {
    return;
  }

  await del(imageKey(slideId));
}

export async function persistSlideImages(slides: GeneratedSlide[]) {
  await Promise.all(
    slides
      .filter((slide) => slide.imageData)
      .map((slide) => saveSlideImage(slide.id, slide.imageData!)),
  );
}

export async function restoreSlideImages(slides: GeneratedSlide[]): Promise<GeneratedSlide[]> {
  const restored = await Promise.all(
    slides.map(async (slide) => {
      if (slide.imageData) {
        return slide;
      }

      const cached = await loadSlideImage(slide.id);

      if (!cached) {
        return slide;
      }

      return { ...slide, imageData: cached };
    }),
  );

  return restored;
}

export async function clearAllSlideImages() {
  if (typeof window === "undefined") {
    return;
  }

  const allKeys = await keys();
  const imageKeys = allKeys.filter(
    (key) => typeof key === "string" && key.startsWith(KEY_PREFIX),
  );

  await Promise.all(imageKeys.map((key) => del(key)));
}
