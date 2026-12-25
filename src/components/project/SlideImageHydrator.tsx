"use client";

import { useEffect, useRef } from "react";

import { loadSlideImages, persistSlideImages } from "@/lib/slide-image-store";
import { useSlideStore } from "@/store/useSlideStore";

/** sessionStorage persist에서 제외된 imageData를 IndexedDB에서 복원·동기화 */
export function SlideImageHydrator() {
  const slides = useSlideStore((state) => state.slides);
  const mergeSlideImages = useSlideStore((state) => state.mergeSlideImages);
  const lastRestoreSignature = useRef<string | null>(null);

  useEffect(() => {
    if (slides.length === 0) {
      lastRestoreSignature.current = null;
      return;
    }

    const signature = slides.map((slide) => slide.id).join("|");

    if (lastRestoreSignature.current === signature) {
      return;
    }

    lastRestoreSignature.current = signature;

    // 그림을 읽어 오는 사이에 고친 글이나 고른 장이 바뀌지 않도록 그림만 합친다.
    void loadSlideImages(slides.filter((slide) => !slide.imageData).map((slide) => slide.id)).then((images) => {
      if (images.size > 0) {
        mergeSlideImages(images);
      }
    });
  }, [slides, mergeSlideImages]);

  useEffect(() => {
    if (slides.length === 0) {
      return;
    }

    const slidesWithImages = slides.filter((slide) => slide.imageData);

    if (slidesWithImages.length === 0) {
      return;
    }

    void persistSlideImages(slidesWithImages);
  }, [slides]);

  return null;
}
