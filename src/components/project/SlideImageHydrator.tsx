"use client";

import { useEffect, useRef } from "react";

import { persistSlideImages, restoreSlideImages } from "@/lib/slide-image-store";
import { useSlideStore } from "@/store/useSlideStore";

/** localStorage persist에서 제외된 imageData를 IndexedDB에서 복원·동기화 */
export function SlideImageHydrator() {
  const slides = useSlideStore((state) => state.slides);
  const setSlides = useSlideStore((state) => state.setSlides);
  const restoreAttempted = useRef(false);

  useEffect(() => {
    if (restoreAttempted.current || slides.length === 0) {
      return;
    }

    restoreAttempted.current = true;

    void restoreSlideImages(slides).then((restored) => {
      const needsUpdate = restored.some(
        (slide, index) => slide.imageData && !slides[index]?.imageData,
      );

      if (needsUpdate) {
        setSlides(restored);
      }
    });
  }, [slides, setSlides]);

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
