import type { SlideStep } from "@/types";

export const wizardStepLabels: Array<{ step: SlideStep; label: string; caption: string }> = [
  { step: 1, label: "기본 설정", caption: "주제와 분량" },
  { step: 2, label: "콘텐츠", caption: "내용 · 이미지 지시" },
  { step: 3, label: "생성 · 내보내기", caption: "프롬프트 · 이미지" },
];

export const WIZARD_MAX_STEP: SlideStep = 3;

export function isWizardReviewStep(step: SlideStep) {
  return step === 3;
}

/** 예전 4단계(디자인·편집형 PPT) 저장값 → 3단계 image-deck로 보정 */
export function normalizeWizardStep(step: SlideStep): SlideStep {
  if (step >= 4) {
    return 3;
  }

  return Math.min(Math.max(step, 1), 3) as SlideStep;
}
