import type { SlideType } from "@/types";

/** SlideForge 오리지널 레이아웃 힌트 — Gamma Smart Layouts 개념만 참고, 이름·구조 자체 설계 */
export interface LayoutHint {
  type: SlideType;
  label: string;
  description: string;
}

export const LAYOUT_HINTS: LayoutHint[] = [
  {
    type: "content",
    label: "텍스트 중심",
    description: "bullet과 설명이 주가 되는 슬라이드",
  },
  {
    type: "image_content",
    label: "스토리 + 비주얼",
    description: "좌 텍스트, 우 AI 일러스트",
  },
  {
    type: "chart",
    label: "데이터 차트",
    description: "막대·선·파이 등 수치 비교",
  },
  {
    type: "kpi",
    label: "KPI 카드",
    description: "핵심 지표 3~5개 그리드",
  },
  {
    type: "comparison",
    label: "Before / After",
    description: "두 안을 나란히 비교",
  },
  {
    type: "section",
    label: "섹션 구분",
    description: "다음 파트로 넘어가는 구간 표지",
  },
];

export function getLayoutHintLabel(type: SlideType) {
  return LAYOUT_HINTS.find((hint) => hint.type === type)?.label ?? type;
}
