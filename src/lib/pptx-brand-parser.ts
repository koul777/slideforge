import type { FontOption, ThemeId, VisualStyle } from "@/types";

import { BUILTIN_BRAND_PRESETS, type BrandPreset } from "./brand-presets";
import { openOfficeZip, UploadedFileError } from "./safe-zip";

export interface ParsedBrandFromPptx {
  name: string;
  description: string;
  dominantColors: string[];
  fontHints: string[];
  suggestedTheme: ThemeId;
  suggestedVisualStyle: VisualStyle;
  suggestedFont: FontOption;
  stylePrompt: string;
}

const THEME_COLOR_TARGETS: Array<{ theme: ThemeId; rgb: [number, number, number] }> = [
  { theme: "corporate-navy", rgb: [15, 23, 42] },
  { theme: "modern-dark", rgb: [19, 23, 38] },
  { theme: "gradient-blue", rgb: [102, 126, 234] },
  { theme: "nature-green", rgb: [74, 222, 128] },
  { theme: "creative-coral", rgb: [249, 115, 22] },
  { theme: "clean-white", rgb: [255, 255, 255] },
];

function parseHexColor(raw: string) {
  const cleaned = raw.replace("#", "").trim();

  if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }

  return null;
}

function colorDistance(a: [number, number, number], b: [number, number, number]) {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");

  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function pickThemeFromColors(colors: string[]): ThemeId {
  if (colors.length === 0) {
    return "corporate-navy";
  }

  const rgb = hexToRgb(colors[0]);
  let best: ThemeId = "corporate-navy";
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const target of THEME_COLOR_TARGETS) {
    const distance = colorDistance(rgb, target.rgb);

    if (distance < bestDistance) {
      bestDistance = distance;
      best = target.theme;
    }
  }

  return best;
}

function mapFontHint(fontName: string): FontOption {
  const lower = fontName.toLowerCase();

  if (lower.includes("ibm") || lower.includes("plex")) {
    return "IBM Plex Sans KR";
  }

  if (lower.includes("noto")) {
    return "Noto Sans KR";
  }

  return "Pretendard";
}

function extractColorsFromXml(xml: string) {
  const colors = new Set<string>();
  const srgbMatches = xml.matchAll(/srgbClr val="([0-9A-Fa-f]{6})"/g);

  for (const match of srgbMatches) {
    const hex = parseHexColor(match[1]);

    if (hex) {
      colors.add(hex);
    }
  }

  const schemeMatches = xml.matchAll(/<a:schemeClr val="([^"]+)"/g);

  for (const match of schemeMatches) {
    const scheme = match[1];

    if (scheme === "accent1") {
      colors.add("2563EB");
    } else if (scheme === "accent2") {
      colors.add("F59E0B");
    } else if (scheme === "dk1") {
      colors.add("0F172A");
    } else if (scheme === "lt1") {
      colors.add("FFFFFF");
    }
  }

  return [...colors];
}

function extractFontsFromXml(xml: string) {
  const fonts = new Set<string>();
  const latinMatches = xml.matchAll(/typeface="([^"]+)"/g);

  for (const match of latinMatches) {
    const name = match[1]?.trim();

    if (name && !name.startsWith("+") && name.length > 2) {
      fonts.add(name);
    }
  }

  return [...fonts];
}

function buildStylePrompt(colors: string[], fonts: string[], slideCount: number) {
  const colorLine = colors.length > 0 ? `주요 색상: #${colors.slice(0, 4).join(", #")}.` : "";
  const fontLine = fonts.length > 0 ? `서체 힌트: ${fonts.slice(0, 3).join(", ")}.` : "";

  return [
    "업로드한 PPTX 브랜드 템플릿에서 추출한 스타일.",
    colorLine,
    fontLine,
    slideCount > 0 ? `원본 덱 ${slideCount}장 분위기를 유지.` : "",
    "과장 없는 전문적 톤, 결론형 액션 타이틀.",
  ]
    .filter(Boolean)
    .join(" ");
}

export async function parseBrandFromPptxBuffer(buffer: Buffer, fileName?: string): Promise<ParsedBrandFromPptx> {
  const zip = await openOfficeZip(buffer, "PPTX");
  const xmlParts: string[] = [];
  let slideCount = 0;

  for (const path of zip.paths) {
    if (path.startsWith("ppt/slides/slide") && path.endsWith(".xml") && !path.includes("_rels")) {
      slideCount += 1;
    }

    if (
      path.includes("theme/theme") ||
      path.includes("slideMasters/slideMaster") ||
      path.includes("slides/slide")
    ) {
      if (path.endsWith(".xml")) {
        xmlParts.push((await zip.text(path)) ?? "");
      }
    }
  }

  if (xmlParts.length === 0) {
    throw new UploadedFileError("PPTX에서 슬라이드와 테마를 찾지 못했습니다. PowerPoint에서 다시 저장한 파일을 올려 주세요.");
  }

  const combined = xmlParts.join("\n");
  const dominantColors = extractColorsFromXml(combined).slice(0, 8);
  const fontHints = extractFontsFromXml(combined).slice(0, 6);
  const suggestedTheme = pickThemeFromColors(dominantColors);
  const suggestedFont = fontHints.length > 0 ? mapFontHint(fontHints[0]) : "Pretendard";
  const baseName = fileName?.replace(/\.pptx$/i, "").trim() || "업로드 브랜드";

  const suggestedVisualStyle: VisualStyle =
    suggestedTheme === "creative-coral" || suggestedTheme === "gradient-blue"
      ? "creative"
      : suggestedTheme === "nature-green"
        ? "minimal"
        : "professional";

  return {
    name: baseName,
    description: `PPTX에서 추출 (${slideCount}장, 색상 ${dominantColors.length}개)`,
    dominantColors,
    fontHints,
    suggestedTheme,
    suggestedVisualStyle,
    suggestedFont,
    stylePrompt: buildStylePrompt(dominantColors, fontHints, slideCount),
  };
}

export function parsedBrandToPreset(parsed: ParsedBrandFromPptx): BrandPreset {
  return {
    id: `pptx-${Date.now()}`,
    name: parsed.name,
    description: parsed.description,
    theme: parsed.suggestedTheme,
    visualStyle: parsed.suggestedVisualStyle,
    stylePrompt: parsed.stylePrompt,
    source: "upload",
    dominantColors: parsed.dominantColors,
    fontHint: parsed.suggestedFont,
  };
}

export function getAllBrandPresets(customPresets: BrandPreset[] = []) {
  return [...BUILTIN_BRAND_PRESETS, ...customPresets];
}
