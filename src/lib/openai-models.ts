import type { DeckRenderMode, ThemeId, VisualStyle } from "@/types";

export function getTextModel() {
  return process.env.OPENAI_TEXT_MODEL?.trim() || "gpt-4.1";
}

export function getImageModel() {
  return process.env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-1";
}

export function getImageSize(deckRenderMode: DeckRenderMode = "editable") {
  if (deckRenderMode === "image-deck") {
    return process.env.OPENAI_IMAGE_SIZE?.trim() || "1536x1024";
  }

  return "1536x1024";
}

export function getImageQuality(deckRenderMode: DeckRenderMode = "editable") {
  if (deckRenderMode === "image-deck") {
    return process.env.OPENAI_IMAGE_QUALITY?.trim() || "high";
  }

  return "high";
}

export function isImageGenerationEnabled() {
  const flag = process.env.ENABLE_IMAGE_GENERATION?.trim().toLowerCase();
  return flag !== "false" && flag !== "0";
}

const VISUAL_STYLE_DIRECTIONS: Record<VisualStyle, string> = {
  professional:
    "Premium corporate keynote slide, McKinsey-grade refinement, deep navy and restrained accent palette, soft cinematic lighting, geometric sans typography, frosted card panels, executive briefing quality — never default PowerPoint",
  creative:
    "Art-directed editorial slide, Behance-feature composition, bold but controlled color blocking, magazine-quality illustration, dramatic lighting with generous whitespace, poster impact without clutter",
  "bold-playful":
    "Modern vibrant pitch slide, harmonious coral and amber accents on clean canvas, rounded cards and friendly icons, energetic but polished — never childish clipart or neon overload",
  minimal:
    "Swiss minimalist slide, 70% whitespace, single accent color, hairline rules and typography-led hierarchy, Dieter Rams restraint, elegant and breathable",
};

const IMAGE_DECK_BASE =
  "Ultra-wide 16:9 finished presentation slide artwork (artifact spec, not illustration). All text rendered inside with crisp Korean typography. Cohesive deck visual system locked upfront: exact hex palette, one image medium, consistent motif. YC Series A / Apple Keynote quality. quality=high for dense text. No clip art, stock photos, corporate defaults, watermarks";

const THEME_COLOR_HINTS: Partial<Record<ThemeId, string>> = {
  "modern-dark": "dark slate and cyan accent palette",
  "clean-white": "light editorial document palette with subtle gray accents",
  "gradient-blue": "sky blue energetic product launch palette",
  "nature-green": "emerald organic sustainability palette",
  "corporate-navy": "navy and gold executive briefing palette",
  "creative-coral": "warm coral creative pitch palette",
};

export function getArtDirection(
  visualStyle: VisualStyle = "professional",
  theme?: ThemeId,
  deckRenderMode: DeckRenderMode = "editable",
) {
  const themeHint = theme ? THEME_COLOR_HINTS[theme] : undefined;

  if (deckRenderMode === "image-deck") {
    return [
      IMAGE_DECK_BASE,
      VISUAL_STYLE_DIRECTIONS[visualStyle],
      themeHint ? `Color palette: ${themeHint}.` : "",
      "Render all headlines, subtitles, dense bullet lists, numbers, and chart labels crisply inside the slide design. Modern Korean sans-serif (Pretendard/Inter style). Use two-column layout or frosted text panels when text is abundant.",
      "Refined executive aesthetic only: soft gradients, thin-line icons, cohesive hex palette. Never clipart, never default PowerPoint template, never neon or garbled text.",
    ]
      .filter(Boolean)
      .join(" ");
  }

  return [
    VISUAL_STYLE_DIRECTIONS[visualStyle],
    themeHint ? `Color mood: ${themeHint}.` : "",
    "Illustration background only, no text, no letters, no logos, no watermarks:",
  ]
    .filter(Boolean)
    .join(" ");
}

/** @deprecated use getArtDirection() */
export const IMAGE_ART_DIRECTION = getArtDirection("professional");
