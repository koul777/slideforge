import type { FontOption, ThemeId, VisualStyle } from "@/types";

export interface BrandPreset {
  id: string;
  name: string;
  description: string;
  theme: ThemeId;
  visualStyle: VisualStyle;
  stylePrompt: string;
  /** Used for uploaded or built-in brand/design presets. */
  source: "builtin" | "upload";
  dominantColors?: string[];
  fontHint?: FontOption;
}

export const BUILTIN_BRAND_PRESETS: BrandPreset[] = [
  {
    id: "executive-blue",
    name: "Executive Blue",
    description: "화이트 기반의 블루 데이터 카드와 차트 중심 임원 보고 스타일",
    theme: "clean-white",
    visualStyle: "professional",
    stylePrompt:
      "브랜드 규칙: white/paper background, cobalt blue #2563EB, cyan #06B6D4, charcoal text. 임원 보고용 카드, 차트, KPI를 우선하고 모든 슬라이드에 같은 grid, 8px card radius, 얇은 border, 큰 액션 타이틀을 유지.",
    source: "builtin",
    dominantColors: ["2563EB", "06B6D4", "111827", "FFFFFF"],
    fontHint: "Pretendard",
  },
  {
    id: "navy-gold-board",
    name: "Navy Gold Board",
    description: "중후한 네이비와 골드 포인트의 경영진 브리핑 스타일",
    theme: "corporate-navy",
    visualStyle: "professional",
    stylePrompt:
      "브랜드 규칙: navy #0B1F3A, gold #D6A84F, paper #F8FAFC. 표지와 섹션은 네이비, 본문은 밝은 캔버스와 네이비 헤더를 사용. 권고안, 리스크, KPI를 컨설팅 덱처럼 정렬.",
    source: "builtin",
    dominantColors: ["0B1F3A", "D6A84F", "F8FAFC", "2563EB"],
    fontHint: "Pretendard",
  },
  {
    id: "product-cyan",
    name: "Product Cyan",
    description: "제품·서비스 발표용 밝은 블루/시안 UI 카드 스타일",
    theme: "gradient-blue",
    visualStyle: "creative",
    stylePrompt:
      "브랜드 규칙: blue #2563EB, cyan #22D3EE, indigo #4F46E5, white cards. 제품 스크린샷 느낌의 UI 패널, 기능 카드, 고객 여정, CTA 레이아웃을 사용하고 과한 장식 없이 선명하게.",
    source: "builtin",
    dominantColors: ["2563EB", "22D3EE", "4F46E5", "FFFFFF"],
    fontHint: "Noto Sans KR",
  },
  {
    id: "learning-coral",
    name: "Learning Coral",
    description: "교육·워크숍용 코랄/앰버 아이콘 카드 스타일",
    theme: "creative-coral",
    visualStyle: "bold-playful",
    stylePrompt:
      "브랜드 규칙: coral #F97316, rose #FB7185, amber #FBBF24, ink #111827. 실습 카드, 질문 박스, 단계형 아이콘을 쓰되 어린이용 클립아트처럼 보이지 않게 정렬과 여백을 유지.",
    source: "builtin",
    dominantColors: ["F97316", "FB7185", "FBBF24", "111827"],
    fontHint: "Pretendard",
  },
  {
    id: "impact-green",
    name: "Impact Green",
    description: "HR/ESG/변화관리용 그린·화이트 스토리텔링 스타일",
    theme: "nature-green",
    visualStyle: "professional",
    stylePrompt:
      "브랜드 규칙: emerald #047857, lime #84CC16, warm white #F8FAF5, ink #17221A. 사람, 변화, 실행 로드맵을 차분한 카드와 타임라인으로 구성하고 스톡사진 느낌은 피함.",
    source: "builtin",
    dominantColors: ["047857", "84CC16", "F8FAF5", "17221A"],
    fontHint: "IBM Plex Sans KR",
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
    raw.theme && VALID_THEMES.includes(raw.theme) ? raw.theme : "clean-white";
  const visualStyle =
    raw.visualStyle && VALID_VISUAL.includes(raw.visualStyle)
      ? raw.visualStyle
      : "professional";

  return {
    id: `upload-${Date.now()}`,
    name: raw.name?.trim() || "업로드 브랜드",
    description: raw.description?.trim() || "사용자가 업로드한 브랜드 프리셋",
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
