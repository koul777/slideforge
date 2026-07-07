import { get, set } from "idb-keyval";

import type { BrandPreset } from "@/lib/brand-presets";

const LIBRARY_KEY = "slideforge-brand-library";

export async function loadBrandLibrary(): Promise<BrandPreset[]> {
  if (typeof window === "undefined") {
    return [];
  }

  const value = await get<BrandPreset[]>(LIBRARY_KEY);

  return Array.isArray(value) ? value : [];
}

export async function saveBrandToLibrary(preset: BrandPreset) {
  const existing = await loadBrandLibrary();
  const withoutDuplicate = existing.filter((item) => item.id !== preset.id);
  const next = [preset, ...withoutDuplicate].slice(0, 20);

  await set(LIBRARY_KEY, next);

  return next;
}

export async function removeBrandFromLibrary(presetId: string) {
  const existing = await loadBrandLibrary();
  const next = existing.filter((item) => item.id !== presetId);

  await set(LIBRARY_KEY, next);

  return next;
}
