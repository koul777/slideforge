"use client";

import { useState } from "react";

import { Step4Review } from "@/components/wizard/Step4Review";
import { Step1Topic } from "@/components/wizard/Step1Topic";
import { Step2Content } from "@/components/wizard/Step2Content";
import { Step3Design } from "@/components/wizard/Step3Design";
import { StepIndicator } from "@/components/wizard/StepIndicator";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSlideStore } from "@/store/useSlideStore";
import type { GenerateSlidesRequest, GenerateSlidesResponse, InputMode } from "@/types";
import {
  fontFamilyMap,
  inputModeLabels,
  stepLabels,
  themeOptions,
  toneLabels,
} from "@/types";

function getStepCopy(inputMode: InputMode) {
  return {
    1: {
      eyebrow: "Step 1",
      title: "모드와 발표 방향을 먼저 정합니다.",
      description:
        "AI 생성 모드와 직접 텍스트 입력 모드 중 하나를 고르고, 주제와 톤, 장수를 먼저 잡아 전체 흐름을 안정적으로 만듭니다.",
      footer:
        "처음부터 모든 옵션을 한 화면에 펼치지 않고, 필요한 입력만 순서대로 진행하도록 흐름을 단순화했습니다.",
    },
    2: {
      eyebrow: "Step 2",
      title:
        inputMode === "ai-generate"
          ? "주제를 바탕으로 AI가 콘텐츠를 기획할 수 있게 설정합니다."
          : "직접 입력한 텍스트를 슬라이드 구조로 재구성할 준비를 합니다.",
      description:
        inputMode === "ai-generate"
          ? "이 단계에서는 참고 키워드나 강조 포인트를 선택적으로 줄 수 있습니다. 비워 두면 AI가 주제와 목적만으로 초안을 만듭니다."
          : "긴 경력 소개나 약력도 그대로 붙여 넣으면 됩니다. 내용이 많아도 사용자가 정한 장수 안에서 우선순위와 정보 밀도를 조절하도록 설계했습니다.",
      footer:
        inputMode === "ai-generate"
          ? "구체적인 방향을 많이 줄수록 원하는 흐름으로 더 정교하게 맞출 수 있습니다."
          : "문단이나 항목 구분이 있으면 결과가 더 안정적입니다. [학력], [경력], [연구] 같은 섹션 표기도 그대로 활용됩니다.",
    },
    3: {
      eyebrow: "Step 3",
      title: "샘플 디자인을 먼저 보고 테마와 폰트를 고릅니다.",
      description:
        "테마 선택과 결과 편집을 분리해서 지금 단계에서는 시안 비교에만 집중할 수 있게 했습니다.",
      footer:
        "다음 단계에서 실제 생성 결과를 편집하고, 슬라이드 순서를 바꾸고, PPT로 바로 내려받을 수 있습니다.",
    },
    4: {
      eyebrow: "Step 4",
      title: "생성 결과를 편집한 뒤 PPT로 다운로드합니다.",
      description:
        "슬라이드 제목과 bullet을 직접 다듬고, 순서를 조정한 뒤 최종 PPT를 내려받을 수 있습니다.",
      footer:
        "결과가 과밀하면 다시 생성해 보고, 필요하면 디자인 단계로 돌아가 테마와 폰트를 바꿔도 됩니다.",
    },
  } as const;
}

export default function HomePage() {
  const {
    content,
    currentStep,
    font,
    inputMode,
    isGenerating,
    nextStep,
    previousStep,
    purpose,
    setIsGenerating,
    setSlides,
    slideCount,
    slides,
    theme,
    title,
    tone,
  } = useSlideStore((state) => ({
    currentStep: state.currentStep,
    inputMode: state.inputMode,
    title: state.title,
    purpose: state.purpose,
    tone: state.tone,
    slideCount: state.slideCount,
    content: state.content,
    theme: state.theme,
    font: state.font,
    slides: state.slides,
    isGenerating: state.isGenerating,
    nextStep: state.nextStep,
    previousStep: state.previousStep,
    setSlides: state.setSlides,
    setIsGenerating: state.setIsGenerating,
  }));

  const [generationError, setGenerationError] = useState<string | null>(null);

  const selectedTheme = themeOptions.find((option) => option.id === theme) ?? themeOptions[0];
  const stepCopy = getStepCopy(inputMode);
  const currentCopy = stepCopy[currentStep];

  const canProceed =
    currentStep === 1
      ? title.trim().length > 0
      : currentStep === 2
        ? inputMode === "direct-text"
          ? content.trim().length > 0
          : true
        : true;

  const handleGenerate = async () => {
    const payload: GenerateSlidesRequest = {
      inputMode,
      title,
      purpose,
      tone,
      slideCount,
      content,
      theme,
      font,
    };

    try {
      setGenerationError(null);
      setIsGenerating(true);

      const response = await fetch("/api/generate-slides", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as GenerateSlidesResponse & {
        error?: string;
        detail?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || data.detail || "슬라이드 생성에 실패했습니다.");
      }

      setSlides(data.slides);
    } catch (error) {
      setGenerationError(
        error instanceof Error ? error.message : "슬라이드 생성 중 알 수 없는 오류가 발생했습니다.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  let stepContent = <Step1Topic />;

  if (currentStep === 2) {
    stepContent = <Step2Content />;
  }

  if (currentStep === 3) {
    stepContent = <Step3Design />;
  }

  if (currentStep === 4) {
    stepContent = <Step4Review errorMessage={generationError} onRetryGenerate={handleGenerate} />;
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(148,163,184,0.16),transparent_24%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] lg:h-screen lg:overflow-hidden">
      <div className="mx-auto max-w-[1240px] px-4 py-2 sm:px-6 lg:flex lg:h-full lg:max-w-[1240px] lg:flex-col lg:px-8">
        <header className="rounded-[28px] border border-white/70 bg-white/82 px-4 py-3 shadow-soft backdrop-blur-xl sm:px-5 sm:py-4 lg:flex-none">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-3xl bg-slate-950 text-sm font-semibold text-white">
                  HK
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">AI Presentation Builder</p>
                  <h1 className="mt-1 text-[1.65rem] font-semibold tracking-tight text-slate-950 sm:text-[1.9rem]">
                    HRKIM PPT 생성기
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 lg:justify-end">
                {[
                  inputModeLabels[inputMode],
                  stepLabels[currentStep - 1]?.label,
                  toneLabels[tone],
                  `${slideCount}장`,
                ].map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 sm:text-sm"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <p className="max-w-4xl text-xs leading-5 text-slate-600 sm:text-sm lg:hidden xl:block">
              AI 생성 모드와 직접 텍스트 입력 모드를 분리했고, 화면 전체가 기본 해상도 안에 더 잘 들어오도록 메인 작업 영역은 뷰포트 기준 높이로 정리했습니다.
            </p>

            <StepIndicator currentStep={currentStep} />
          </div>
        </header>

        <section className="py-3 lg:flex-1 lg:min-h-0 lg:py-2">
          <Card
            className="flex min-h-[540px] flex-col overflow-hidden border-slate-200/80 bg-white/92 lg:h-full"
            style={{ fontFamily: fontFamilyMap[font] }}
          >
            <CardHeader className="border-b border-slate-200/80 px-5 py-3 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div className="max-w-4xl">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-400">
                    {currentCopy.eyebrow}
                  </p>
                  <CardTitle className="mt-2 text-balance text-[1.7rem] font-semibold tracking-tight text-slate-950 sm:text-[1.9rem]">
                    {currentCopy.title}
                  </CardTitle>
                  <p className="mt-2 max-w-3xl text-sm leading-5 text-slate-600">{currentCopy.description}</p>
                </div>

                <div className="grid gap-2 sm:grid-cols-3 xl:min-w-[390px]">
                  {[
                    { label: "현재 단계", value: stepLabels[currentStep - 1]?.label },
                    { label: "선택 테마", value: selectedTheme.name },
                    { label: "생성 상태", value: slides.length > 0 ? `${slides.length}장 준비됨` : "아직 미생성" },
                  ].map((item) => (
                    <div key={item.label} className="rounded-[20px] border border-slate-200 bg-slate-50/80 px-4 py-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">{item.label}</p>
                      <p className="mt-1.5 text-sm font-medium text-slate-900">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent className="min-h-0 flex-1 overflow-y-auto px-5 py-3 sm:px-6 lg:px-8 lg:pb-20">
              {stepContent}
            </CardContent>

            <div className="border-t border-slate-200/80 bg-white/96 px-5 py-3 shadow-[0_-18px_40px_-32px_rgba(15,23,42,0.45)] sm:px-6 lg:z-20 lg:flex-none lg:px-8 lg:backdrop-blur">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <p className="max-w-2xl text-xs leading-5 text-slate-500 lg:hidden 2xl:block">{currentCopy.footer}</p>
                <div className="flex flex-wrap items-center gap-3 self-end xl:self-auto">
                  {currentStep > 1 ? (
                    <Button disabled={isGenerating} onClick={previousStep} variant="ghost">
                      이전
                    </Button>
                  ) : null}

                  {currentStep < 4 ? (
                    <Button disabled={!canProceed || isGenerating} onClick={nextStep} size="lg">
                      {currentStep === 1
                        ? "콘텐츠 설정으로"
                        : currentStep === 2
                          ? "디자인 선택으로"
                          : "편집 화면으로"}
                    </Button>
                  ) : (
                    <Button disabled={isGenerating} onClick={handleGenerate} size="lg">
                      {isGenerating ? (
                        <>
                          <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          슬라이드 생성 중...
                        </>
                      ) : slides.length > 0 ? (
                        "슬라이드 다시 생성"
                      ) : inputMode === "ai-generate" ? (
                        "AI 초안 생성하기"
                      ) : (
                        "슬라이드 생성하기"
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </Card>
        </section>
      </div>
    </main>
  );
}


