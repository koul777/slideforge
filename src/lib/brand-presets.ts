import type { FontOption, ThemeId, VisualStyle } from "@/types";

export interface BrandPreset {
  id: string;
  name: string;
  description: string;
  theme: ThemeId;
  visualStyle: VisualStyle;
  stylePrompt: string;
  /** PPTX Skill 업로드 전 JSON 프리셋으로 사용 */
  source: "builtin" | "upload";
  dominantColors?: string[];
  fontHint?: FontOption;
}

export const BUILTIN_BRAND_PRESETS: BrandPreset[] = [
  {
    id: "hr-public",
    name: "공공 HR 브리핑",
    description: "공공기관 임원·인사담당 대상, 신뢰감 있는 네이비·절제된 비주얼",
    theme: "corporate-navy",
    visualStyle: "professional",
    stylePrompt:
      "공공기관 임원 대상. 전문적이지만 이해하기 쉬운 톤. 도입-현황-과제-로드맵 순. 과장 없이 근거 중심.",
    source: "builtin",
  },
  {
    id: "product-launch",
    name: "프로덕트 런치",
    description: "에너지 있는 블루 그라데이션, 기능·가치 중심 피치",
    theme: "gradient-blue",
    visualStyle: "creative",
    stylePrompt:
      "신규 서비스 소개. 문제-솔루션-데모-CTA 흐름. 짧은 헤드라인, 강한 비주얼, 수치는 검증된 것만.",
    source: "builtin",
  },
  {
    id: "workshop-playful",
    name: "워크숍·교육",
    description: "밝은 코랄 톤, 참여형 교육·워크숍용",
    theme: "creative-coral",
    visualStyle: "bold-playful",
    stylePrompt:
      "교육·워크숍 발표. 친근한 톤, 활동·토론 포인트 포함. bullet은 짧고 행동 유도형.",
    source: "builtin",
  },
  {
    id: "esg-story",
    name: "ESG·임팩트",
    description: "그린 톤, 사람·지속가능성 스토리텔링",
    theme: "nature-green",
    visualStyle: "minimal",
    stylePrompt:
      "ESG·조직문화·변화관리. 사람 중심 내러티브, 과장 없는 임팩트 지표, 따뜻하지만 전문적인 톤.",
    source: "builtin",
  },
];

export interface UploadedBrandPreset {
  name?: string;
  description?: string;
  theme?: ThemeId;
  visualStyle?: VisualStyle;
  stylePrompt?: string;
}

const VALID_THEMES: ThemeId[] = [
  "modern-dark",
  "clean-white",
  "gradient-blue",
  "nature-green",
  "corporate-navy",
  "creative-coral",
];

const VALID_VISUAL: VisualStyle[] = ["professional", "creative", "bold-playful", "minimal"];

export function parseUploadedBrandPreset(json: unknown): BrandPreset {
  if (!json || typeof json !== "object") {
    throw new Error("브랜드 프리셋 JSON 형식이 올바르지 않습니다.");
  }

  const raw = json as UploadedBrandPreset;

  const theme =
    raw.theme && VALID_THEMES.includes(raw.theme) ? raw.theme : "corporate-navy";
  const visualStyle =
    raw.visualStyle && VALID_VISUAL.includes(raw.visualStyle)
      ? raw.visualStyle
      : "professional";

  return {
    id: `upload-${Date.now()}`,
    name: raw.name?.trim() || "업로드 브랜드",
    description: raw.description?.trim() || "사용자 업로드 브랜드 Skill 프리셋",
    theme,
    visualStyle,
    stylePrompt: raw.stylePrompt?.trim() || "",
    source: "upload",
  };
}

export function getBrandPresetById(id: string | null | undefined) {
  if (!id) {
    return undefined;
  }

  return BUILTIN_BRAND_PRESETS.find((preset) => preset.id === id);
}
