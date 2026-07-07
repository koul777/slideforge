import type { DeckFormat, DeckRenderMode, ThemeId, Tone, VisualStyle } from "@/types";

/** SlideForge 전용 덱 프리셋 — 경쟁사 템플릿 복제 없음 */
export interface DeckTemplate {
  id: string;
  name: string;
  description: string;
  theme: ThemeId;
  tone: Tone;
  deckFormat: DeckFormat;
  visualStyle: VisualStyle;
  deckRenderMode: DeckRenderMode;
  stylePrompt: string;
  suggestedSlideCount: number;
}

export const deckTemplates: DeckTemplate[] = [
  {
    id: "executive-brief",
    name: "임원 브리핑",
    description: "결론 우선, 네이비 톤, KPI·차트 비중",
    theme: "corporate-navy",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "editable",
    stylePrompt:
      "임원 15분 브리핑. 결론→근거→실행 과제 순. 슬라이드당 메시지 1개, 수치는 KPI 또는 차트로.",
    suggestedSlideCount: 10,
  },
  {
    id: "training-workshop",
    name: "교육·워크숍",
    description: "밝은 톤, 비주얼 많은 발표자 슬라이드",
    theme: "creative-coral",
    tone: "casual",
    deckFormat: "presenter",
    visualStyle: "bold-playful",
    deckRenderMode: "editable",
    stylePrompt: "실습형 교육. 예시와 질문을 섞고, 각 섹션마다 핵심 한 줄 요약.",
    suggestedSlideCount: 12,
  },
  {
    id: "policy-report",
    name: "정책·보고서",
    description: "상세 덱, 문서형 bullet 밀도",
    theme: "clean-white",
    tone: "academic",
    deckFormat: "detailed",
    visualStyle: "minimal",
    deckRenderMode: "editable",
    stylePrompt: "공공·정책 보고. 근거와 배경을 풍부히, 표지와 요약만 비주얼.",
    suggestedSlideCount: 15,
  },
  {
    id: "product-launch",
    name: "제품 소개",
    description: "역동적 블루, 스토리+비주얼",
    theme: "gradient-blue",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "creative",
    deckRenderMode: "editable",
    stylePrompt: "문제→솔루션→기능→고객 가치→다음 단계. 제품 스크린샷 느낌의 일러스트.",
    suggestedSlideCount: 8,
  },
  {
    id: "hr-transformation",
    name: "HR 변화관리",
    description: "사람·조직 스토리, 그린 톤",
    theme: "nature-green",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "editable",
    stylePrompt: "HR·조직문화 변화. 공감 스토리 후 실행 로드맵. 변화 저항 포인트 포함.",
    suggestedSlideCount: 10,
  },
  {
    id: "research-summary",
    name: "연구·분석 요약",
    description: "미니멀, 차트·비교 강조",
    theme: "modern-dark",
    tone: "minimal",
    deckFormat: "detailed",
    visualStyle: "minimal",
    deckRenderMode: "editable",
    stylePrompt: "연구 결과 요약. 가설→방법→발견→시사점. 불확실성은 명시.",
    suggestedSlideCount: 12,
  },
];

/** AI 이미지 덱 전용 — 슬라이드마다 ChatGPT 비주얼 생성 */
export const imageDeckTemplates: DeckTemplate[] = [
  {
    id: "keynote-visual",
    name: "키노트 비주얼",
    description: "임원 키노트, 네이비·골드, 슬라이드 전부 AI 이미지",
    theme: "corporate-navy",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "image-deck",
    stylePrompt: "15분 키노트. 강한 비주얼 메타포, 슬라이드당 한 메시지, 결론형 흐름.",
    suggestedSlideCount: 10,
  },
  {
    id: "story-pitch",
    name: "스토리 피치",
    description: "크리에이티브 풀비주얼, 투자·제안 피치",
    theme: "creative-coral",
    tone: "casual",
    deckFormat: "presenter",
    visualStyle: "creative",
    deckRenderMode: "image-deck",
    stylePrompt: "문제→인사이트→솔루션→임팩트. 포스터형 비주얼, 감정선 강조.",
    suggestedSlideCount: 8,
  },
  {
    id: "edu-visual",
    name: "교육 비주얼 덱",
    description: "밝고 친근한 일러스트, 워크숍·세미나",
    theme: "gradient-blue",
    tone: "casual",
    deckFormat: "presenter",
    visualStyle: "bold-playful",
    deckRenderMode: "image-deck",
    stylePrompt: "교육 세션. 개념→예시→실습 포인트. 밝고 이해하기 쉬운 비주얼.",
    suggestedSlideCount: 12,
  },
  {
    id: "hr-visual",
    name: "HR 비주얼 스토리",
    description: "사람·조직 테마, 그린 톤 이미지 덱",
    theme: "nature-green",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "image-deck",
    stylePrompt: "HR·조직문화. 공감 스토리, 변화관리, 실행 로드맵. 따뜻한 일러스트.",
    suggestedSlideCount: 10,
  },
  {
    id: "tech-keynote",
    name: "테크 키노트",
    description: "다크 모던, 제품·AI 발표",
    theme: "modern-dark",
    tone: "minimal",
    deckFormat: "presenter",
    visualStyle: "creative",
    deckRenderMode: "image-deck",
    stylePrompt: "기술·AI 발표. 미래지향 비주얼, 제품 가치 중심, 미니멀 텍스트.",
    suggestedSlideCount: 8,
  },
  {
    id: "brief-visual",
    name: "짧은 브리핑 6장",
    description: "6장 압축, 빠른 의사결정용",
    theme: "clean-white",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "minimal",
    deckRenderMode: "image-deck",
    stylePrompt: "6장 압축 브리핑. 현황→과제→선택지→권고안. 절제된 비주얼.",
    suggestedSlideCount: 6,
  },
];

export function getDeckTemplate(id: string) {
  return [...deckTemplates, ...imageDeckTemplates].find((template) => template.id === id);
}

export function getTemplatesForRenderMode(mode: DeckRenderMode) {
  return mode === "image-deck" ? imageDeckTemplates : deckTemplates;
}
