import type { ThemeId, ThemeStyleVariant } from "@/types";

export interface ThemeColorTokens {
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
  webBackground: string;
}

/** Shared source of truth for browser preview and PowerPoint export. */
export const THEME_COLOR_TOKENS: Record<ThemeId, ThemeColorTokens> = {
  "modern-dark": {
    id: "modern-dark", name: "Modern Dark", styleVariant: "focus",
    background: "0B1020", backgroundAlt: "17213B", text: "F7F9FC",
    accent: "67E8F9", accentAlt: "A78BFA", muted: "AAB6CE",
    panel: "141D32", border: "2A3858", sectionBackground: "111A31",
    sectionText: "F7F9FC", footer: "8290AB", markerText: "08111F",
    webBackground: "radial-gradient(circle at 84% 12%, #1f3154 0%, #0b1020 38%, #070b16 100%)",
  },
  "clean-white": {
    id: "clean-white", name: "Clean White", styleVariant: "editorial",
    background: "F7F8FB", backgroundAlt: "E9EEF7", text: "111827",
    accent: "315CF4", accentAlt: "7C3AED", muted: "667085",
    panel: "FFFFFF", border: "DDE3EC", sectionBackground: "2448C8",
    sectionText: "FFFFFF", footer: "7A8496", markerText: "FFFFFF",
    webBackground: "linear-gradient(145deg, #ffffff 0%, #f7f8fb 58%, #eef2f8 100%)",
  },
  "gradient-blue": {
    id: "gradient-blue", name: "Gradient Blue", styleVariant: "stack",
    background: "3157D8", backgroundAlt: "6746D6", text: "FFFFFF",
    accent: "8FF3E2", accentAlt: "FFDD7D", muted: "DDE5FF",
    panel: "526FE0", border: "9CAFF4", sectionBackground: "4934B6",
    sectionText: "FFFFFF", footer: "D5DEFF", markerText: "122453",
    webBackground: "linear-gradient(135deg, #2857d8 0%, #4f50d9 50%, #7142c4 100%)",
  },
  "nature-green": {
    id: "nature-green", name: "Nature Green", styleVariant: "organic",
    background: "F3F7F2", backgroundAlt: "DFEFE5", text: "17382D",
    accent: "2F9E72", accentAlt: "E4A853", muted: "60776E",
    panel: "FFFFFF", border: "CDE1D7", sectionBackground: "246F55",
    sectionText: "F7FFF9", footer: "6B8178", markerText: "FFFFFF",
    webBackground: "radial-gradient(circle at 90% 8%, #dcefe3 0%, #f3f7f2 42%, #edf4ef 100%)",
  },
  "corporate-navy": {
    id: "corporate-navy", name: "Corporate Navy", styleVariant: "executive",
    background: "071529", backgroundAlt: "10284A", text: "F5F8FC",
    accent: "F4C76B", accentAlt: "5EC8E5", muted: "A9B7CC",
    panel: "10243E", border: "294360", sectionBackground: "0D2949",
    sectionText: "FFF9EA", footer: "879AB2", markerText: "182235",
    webBackground: "linear-gradient(145deg, #071529 0%, #0b203b 58%, #0f2946 100%)",
  },
  "creative-coral": {
    id: "creative-coral", name: "Creative Coral", styleVariant: "playful",
    background: "FFF8F3", backgroundAlt: "FFE4DA", text: "3B2530",
    accent: "FF6B4A", accentAlt: "6C5CE7", muted: "80636D",
    panel: "FFFFFF", border: "F1D8CF", sectionBackground: "E9573D",
    sectionText: "FFF9F6", footer: "9B7273", markerText: "FFFFFF",
    webBackground: "radial-gradient(circle at 88% 12%, #ffe2d5 0%, #fff8f3 40%, #fff4ef 100%)",
  },
};

function mixHex(from: string, to: string, share: number) {
  const channel = (at: number) =>
    Math.round(parseInt(from.slice(at, at + 2), 16) * (1 - share) + parseInt(to.slice(at, at + 2), 16) * share)
      .toString(16)
      .padStart(2, "0");
  return `${channel(0)}${channel(2)}${channel(4)}`.toUpperCase();
}

/** 화면, PPTX, PDF가 함께 쓰는 차트 색. 배경색과 비슷한 색은 넣지 않는다. */
export function getChartPalette(
  tokens: Pick<ThemeColorTokens, "accent" | "accentAlt" | "muted" | "text">,
) {
  return [
    tokens.accent,
    tokens.accentAlt,
    tokens.muted,
    mixHex(tokens.accent, tokens.text, 0.45),
    mixHex(tokens.accentAlt, tokens.text, 0.45),
    mixHex(tokens.muted, tokens.text, 0.5),
  ];
}

export function hexToCssRgb(hex: string) {
  const value = hex.replace("#", "");
  return `#${value.length === 6 ? value : value.padStart(6, "0")}`;
}

export function tokenToWebCssVars(tokens: ThemeColorTokens) {
  return {
    "--slide-bg": tokens.webBackground,
    "--slide-text": hexToCssRgb(tokens.text),
    "--slide-accent": hexToCssRgb(tokens.accent),
    "--slide-accent-alt": hexToCssRgb(tokens.accentAlt),
    "--slide-muted": hexToCssRgb(tokens.muted),
    "--slide-panel": hexToCssRgb(tokens.panel),
    "--slide-border": hexToCssRgb(tokens.border),
  };
}
