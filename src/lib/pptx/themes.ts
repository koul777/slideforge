import { THEME_COLOR_TOKENS } from "@/lib/theme-tokens";
import type { FontOption, ThemeId, ThemeStyleVariant } from "@/types";

export interface PptThemeDefinition {
  id: ThemeId;
  name: string;
  styleVariant: ThemeStyleVariant;
  background: string;
  backgroundAlt: string;
  text: string;
  accent: string;
  accentAlt: string;
  muted: string;
  panel: string;
  border: string;
  sectionBackground: string;
  sectionText: string;
  footer: string;
  markerText: string;
}

export const pptThemeMap: Record<ThemeId, PptThemeDefinition> = Object.fromEntries(
  Object.values(THEME_COLOR_TOKENS).map((tokens) => [
    tokens.id,
    {
      id: tokens.id,
      name: tokens.name,
      styleVariant: tokens.styleVariant,
      background: tokens.background,
      backgroundAlt: tokens.backgroundAlt,
      text: tokens.text,
      accent: tokens.accent,
      accentAlt: tokens.accentAlt,
      muted: tokens.muted,
      panel: tokens.panel,
      border: tokens.border,
      sectionBackground: tokens.sectionBackground,
      sectionText: tokens.sectionText,
      footer: tokens.footer,
      markerText: tokens.markerText,
    },
  ]),
) as Record<ThemeId, PptThemeDefinition>;

export function getPptTheme(themeId: ThemeId) {
  return pptThemeMap[themeId];
}

export function getPptFontFace(font: FontOption) {
  if (font === "Noto Sans KR") {
    return "Noto Sans KR";
  }

  if (font === "IBM Plex Sans KR") {
    return "IBM Plex Sans KR";
  }

  return "Pretendard";
}

export function getPptFallbackFontFace(font: FontOption) {
  const primary = getPptFontFace(font);
  return `${primary}, Malgun Gothic`;
}
