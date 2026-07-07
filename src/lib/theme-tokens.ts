import type { ThemeId, ThemeStyleVariant } from "@/types";

export interface ThemeColorTokens {
  id: ThemeId;
  name: string;
  styleVariant: ThemeStyleVariant;
  background: string;
  backgroundAlt: string;
  text: string;
  accent: string;
  muted: string;
  panel: string;
  border: string;
  sectionBackground: string;
  sectionText: string;
  footer: string;
  markerText: string;
  /** 웹 미리보기용 CSS background (gradient 허용) */
  webBackground: string;
}

/** 웹(globals.css) ↔ PPT(themes.ts) 단일 색상 소스 */
export const THEME_COLOR_TOKENS: Record<ThemeId, ThemeColorTokens> = {
  "modern-dark": {
    id: "modern-dark",
    name: "Modern Dark",
    styleVariant: "focus",
    background: "131726",
    backgroundAlt: "20273B",
    text: "F3F5FA",
    accent: "E94560",
    muted: "C7CEDD",
    panel: "242C43",
    border: "303A56",
    sectionBackground: "E94560",
    sectionText: "FFF7F8",
    footer: "AEB7CA",
    markerText: "FFFFFF",
    webBackground: "#1a1a2e",
  },
  "clean-white": {
    id: "clean-white",
    name: "Clean White",
    styleVariant: "editorial",
    background: "FFFFFF",
    backgroundAlt: "EEF4FF",
    text: "202631",
    accent: "2563EB",
    muted: "667084",
    panel: "F7FAFF",
    border: "DCE6F9",
    sectionBackground: "2563EB",
    sectionText: "FFFFFF",
    footer: "7A869B",
    markerText: "FFFFFF",
    webBackground: "#ffffff",
  },
  "gradient-blue": {
    id: "gradient-blue",
    name: "Gradient Blue",
    styleVariant: "stack",
    background: "667EEA",
    backgroundAlt: "764BA2",
    text: "FFFFFF",
    accent: "D8E5FF",
    muted: "E7ECFF",
    panel: "7F8EEB",
    border: "C0CAFF",
    sectionBackground: "764BA2",
    sectionText: "FFFFFF",
    footer: "E6EAFF",
    markerText: "2A366B",
    webBackground: "linear-gradient(135deg, #667eea, #764ba2)",
  },
  "nature-green": {
    id: "nature-green",
    name: "Nature Green",
    styleVariant: "organic",
    background: "F0F7F0",
    backgroundAlt: "E1F2E3",
    text: "284315",
    accent: "4ADE80",
    muted: "5E7950",
    panel: "E7F7EB",
    border: "CBE8D1",
    sectionBackground: "4ADE80",
    sectionText: "17310C",
    footer: "5B7550",
    markerText: "18320D",
    webBackground: "#f0f7f0",
  },
  "corporate-navy": {
    id: "corporate-navy",
    name: "Corporate Navy",
    styleVariant: "executive",
    background: "0F172A",
    backgroundAlt: "172554",
    text: "E7ECF5",
    accent: "F59E0B",
    muted: "B1BCD0",
    panel: "16213D",
    border: "334666",
    sectionBackground: "F59E0B",
    sectionText: "1C2433",
    footer: "A5B0C2",
    markerText: "1F2937",
    webBackground: "#0f172a",
  },
  "creative-coral": {
    id: "creative-coral",
    name: "Creative Coral",
    styleVariant: "playful",
    background: "FFF5F5",
    backgroundAlt: "FFE5DD",
    text: "A8481A",
    accent: "F97316",
    muted: "C76A43",
    panel: "FFF1E7",
    border: "F8D3BF",
    sectionBackground: "F97316",
    sectionText: "FFF7F2",
    footer: "C96C4A",
    markerText: "FFFFFF",
    webBackground: "#fff5f5",
  },
};

export function hexToCssRgb(hex: string) {
  const value = hex.replace("#", "");

  return `#${value.length === 6 ? value : value.padStart(6, "0")}`;
}

export function tokenToWebCssVars(tokens: ThemeColorTokens) {
  return {
    "--slide-bg": tokens.webBackground,
    "--slide-text": hexToCssRgb(tokens.text.length === 6 ? tokens.text : `000000`),
    "--slide-accent": hexToCssRgb(tokens.accent),
    "--slide-muted": `color-mix(in srgb, ${hexToCssRgb(tokens.text)} 66%, transparent)`,
    "--slide-panel": `color-mix(in srgb, ${hexToCssRgb(tokens.panel)} 90%, transparent)`,
    "--slide-border": `color-mix(in srgb, ${hexToCssRgb(tokens.border)} 80%, transparent)`,
  };
}
