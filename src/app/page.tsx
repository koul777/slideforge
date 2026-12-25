"use client";

import { useEffect, useState } from "react";

import { ProjectFileControls } from "@/components/project/ProjectFileControls";
import { SlideImageHydrator } from "@/components/project/SlideImageHydrator";

import { Step4Review } from "@/components/wizard/Step4Review";
import { Step1Topic } from "@/components/wizard/Step1Topic";
import { Step2Content } from "@/components/wizard/Step2Content";
import { StepProgress, StepRail } from "@/components/wizard/StepIndicator";
import { Button } from "@/components/ui/button";
import { useSlideStore } from "@/store/useSlideStore";
import {
  aiProviderLabels,
  fetchAIAuthStatus,
  getAIProviderBlockReason,
} from "@/lib/ai-auth-client";
import { getApiErrorMessage } from "@/lib/api-error";
import { MAX_SOURCE_CHARS } from "@/lib/ai-request-validation";
import { generateSlideImagesProgressively } from "@/lib/progressive-image-generation";
import { isWizardReviewStep, normalizeWizardStep, wizardStepLabels, WIZARD_MAX_STEP } from "@/lib/wizard-steps";
import { persistSlideImages } from "@/lib/slide-image-store";
import type {
  GenerateOutlineResponse,
  GenerateSlidesRequest,
  GenerateSlidesResponse,
  DeckRenderMode,
  InputMode,
} from "@/types";
import {
  deckFormatLabels,
  fontFamilyMap,
  generationModeLabels,
  inputModeLabels,
} from "@/types";

function getStepCopy(inputMode: InputMode, deckRenderMode: DeckRenderMode) {
  const isImageDeck = deckRenderMode === "image-deck";

  return {
    1: {
      eyebrow: "01 — Setup",
      title: inputMode === "direct-text" ? "주제와 원문을 정하세요" : "무엇을 발표하나요?",
      description:
        inputMode === "direct-text"
          ? "직접 입력 모드 — 원문을 붙여 넣으면 선택한 구독형 AI가 슬라이드로 재구성합니다."
          : "주제·톤·장수만 정하면 됩니다. 기본 출력은 이미지 API 비용이 없는 편집형 슬라이드입니다.",
    },
    2: {
      eyebrow: "02 — Content",
      title: inputMode === "direct-text" ? "원문을 확인·보완하세요" : "내용과 이미지 지시를 적어 주세요",
      description:
        inputMode === "direct-text"
          ? "Step 1에서 넣은 원문을 다듬거나, 이미지 톤·레이아웃 지시를 추가할 수 있습니다."
          : "발표 키워드와 원하는 비주얼·톤을 적으면 선택한 구독형 AI가 장별 내용을 구성합니다.",
    },
    3: {
      eyebrow: "03 — Studio",
      title: isImageDeck ? "프롬프트를 다듬고 이미지를 만드세요" : "슬라이드를 편집하고 내보내세요",
      description: isImageDeck
        ? "장별 이미지 프롬프트를 검토한 뒤 이미지를 생성합니다. 이 기능은 이미지 API 비용이 들 수 있습니다."
        : "텍스트·차트·KPI를 앱에서 편집하고 PowerPoint 또는 PDF로 내보냅니다.",
    },
  } as const;
}

export default function HomePage() {
  const {
    aiProvider,
    content,
    currentStep,
    deckFormat,
    deckRenderMode,
    font,
    generationMode,
    inputMode,
    isGenerating,
    nextStep,
    outline,
    outlineApproved,
    previousStep,
    replaceSlide,
    setCurrentStep,
    purpose,
    setIsGenerating,
    setOutline,
    setOutlineApproved,
    setSlides,
    slideCount,
    slides,
    stylePrompt,
    theme,
    title,
    tone,
    visualStyle,
  } = useSlideStore((state) => ({
    aiProvider: state.aiProvider,
    currentStep: state.currentStep,
    inputMode: state.inputMode,
    title: state.title,
    purpose: state.purpose,
    tone: state.tone,
    slideCount: state.slideCount,
    content: state.content,
    theme: state.theme,
    font: state.font,
    deckFormat: state.deckFormat,
    deckRenderMode: state.deckRenderMode,
    visualStyle: state.visualStyle,
    generationMode: state.generationMode,
    stylePrompt: state.stylePrompt,
    outline: state.outline,
    outlineApproved: state.outlineApproved,
    slides: state.slides,
    isGenerating: state.isGenerating,
    nextStep: state.nextStep,
    previousStep: state.previousStep,
    setCurrentStep: state.setCurrentStep,
    setSlides: state.setSlides,
    replaceSlide: state.replaceSlide,
    setIsGenerating: state.setIsGenerating,
    setOutline: state.setOutline,
    setOutlineApproved: state.setOutlineApproved,
  }));

  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationStatus, setGenerationStatus] = useState<string | null>(null);
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);
  const [designSystem, setDesignSystem] = useState<string | undefined>(undefined);

  const wizardLabels = wizardStepLabels;
  const maxStep = WIZARD_MAX_STEP;
  const isReviewStep = isWizardReviewStep(currentStep);
  const stepCopy = getStepCopy(inputMode, deckRenderMode);
  const currentCopy = stepCopy[currentStep as keyof typeof stepCopy];
  const isContentWithinLimit = content.length <= MAX_SOURCE_CHARS;

  useEffect(() => {
    const normalized = normalizeWizardStep(currentStep);

    if (normalized !== currentStep) {
      setCurrentStep(normalized);
    }

  }, [currentStep, setCurrentStep]);

  const ensureProviderAuthenticated = async () => {
    try {
      const authStatus = await fetchAIAuthStatus();
      const reason = getAIProviderBlockReason(authStatus, aiProvider);

      if (!reason) {
        return true;
      }

      setGenerationError(reason);
      setGenerationStatus(null);
      setCurrentStep(1);
      return false;
    } catch {
      setGenerationError("로컬 AI 로그인 상태를 확인하지 못했습니다. 1단계에서 다시 확인해 주세요.");
      setGenerationStatus(null);
      setCurrentStep(1);
      return false;
    }
  };

  const canProceed =
    currentStep === 1
      ? inputMode === "direct-text"
        ? title.trim().length > 0 && content.trim().length > 0 && isContentWithinLimit
        : title.trim().length > 0
      : currentStep === 2
        ? inputMode === "direct-text"
          ? content.trim().length > 0 && isContentWithinLimit
          : isContentWithinLimit
        : true;

  const handleGenerateOutline = async () => {
    if (!(await ensureProviderAuthenticated())) {
      return;
    }

    try {
      setGenerationError(null);
      setGenerationNotice(null);
      setGenerationStatus(null);
      setIsGenerating(true);
      setGenerationStatus("가이드 모드 — 아웃라인 생성 중...");

      const response = await fetch("/api/generate-outline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aiProvider,
          inputMode,
          title,
          purpose,
          tone,
          slideCount,
          content,
          theme,
          font,
          deckFormat,
          visualStyle,
          deckRenderMode,
          stylePrompt,
        }),
      });

      const data = (await response.json()) as GenerateOutlineResponse & {
        error?: string;
        detail?: string;
      };

      if (!response.ok) {
        throw new Error(getApiErrorMessage(data, "아웃라인 생성에 실패했습니다."));
      }

      setOutline(data.outline);
      setGenerationNotice(data.notice ?? null);
      setGenerationStatus("아웃라인을 검토한 뒤 승인해 주세요.");
    } catch (error) {
      setGenerationError(
        error instanceof Error ? error.message : "아웃라인 생성 중 알 수 없는 오류가 발생했습니다.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateSlides = async (approvedOutlineOverride?: typeof outline) => {
    const approvedOutline =
      approvedOutlineOverride ?? (outlineApproved ? outline : undefined);

    const payload: GenerateSlidesRequest = {
      aiProvider,
      inputMode,
      title,
      purpose,
      tone,
      slideCount,
      content,
      theme,
      font,
      deckFormat,
      visualStyle,
      generationMode,
      deckRenderMode,
      stylePrompt,
      approvedOutline: approvedOutline && approvedOutline.length > 0 ? approvedOutline : undefined,
    };

    if (
      slides.length > 0 &&
      !window.confirm(
        `지금 있는 슬라이드 ${slides.length}장을 새로 만든 슬라이드로 바꿀까요? 직접 고친 내용은 사라집니다.`,
      )
    ) {
      return;
    }

    if (!(await ensureProviderAuthenticated())) {
      return;
    }

    try {
      setGenerationError(null);
      setGenerationNotice(null);
      setGenerationStatus(null);
      setIsGenerating(true);

      setGenerationStatus("슬라이드 주제·구조 기획 중...");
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
        designSystem?: string;
      };

      if (!response.ok) {
        throw new Error(getApiErrorMessage(data, "슬라이드 생성에 실패했습니다."));
      }

      // 1단계 완료: 장별 구성안을 즉시 표시. 이미지는 검토 후 별도 단계에서 병렬 생성한다.
      setSlides(data.slides);
      setGenerationNotice(data.notice ?? null);
      setDesignSystem(data.designSystem);
      // 만들기에 성공했을 때만 승인한 것으로 남긴다. 실패하거나 취소하면 아웃라인 검토 화면이 그대로 있다.
      setOutlineApproved(Boolean(approvedOutline?.length));

      const needsImages = deckRenderMode === "image-deck";

      setGenerationStatus(
        needsImages
          ? `프롬프트 ${data.slides.length}장 완료 — 장별 프롬프트를 확인·수정한 뒤 이미지를 생성하세요`
          : `슬라이드 ${data.slides.length}장 생성 완료`,
      );
    } catch (error) {
      const raw = error instanceof Error ? error.message : "슬라이드 생성 중 알 수 없는 오류가 발생했습니다.";
      setGenerationError(
        raw === "Failed to fetch"
          ? "서버에 연결하지 못했습니다. SlideForge(localhost:3000)가 실행 중인지 확인한 뒤 새로고침하고 다시 시도하세요."
          : raw,
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // 2단계: 구성안 검토가 끝난 슬라이드의 이미지를 병렬로 생성
  const handleGenerateImages = async () => {
    if (deckRenderMode !== "image-deck") {
      return;
    }

    const currentSlides = useSlideStore.getState().slides;
    const targets = currentSlides.filter(
      (slide) => !slide.imageData,
    );

    if (targets.length === 0) {
      return;
    }

    try {
      setGenerationError(null);
      setIsGenerating(true);
      setGenerationStatus(`슬라이드 이미지 0/${targets.length}장 — 병렬 생성 중...`);

      const imageResult = await generateSlideImagesProgressively({
        slides: targets,
        deckTitle: title,
        visualStyle,
        theme,
        deckFormat,
        deckRenderMode,
        stylePrompt,
        purpose,
        tone,
        content,
        designSystem,
        concurrency: 3,
        onSlideDone: (updated) => {
          replaceSlide(updated);
          void persistSlideImages([updated]);
        },
        onProgress: (done, total) => {
          setGenerationStatus(`슬라이드 이미지 ${done}/${total}장 완성 — 병렬 생성 중...`);
        },
      });

      setGenerationStatus(
        imageResult.failed > 0
          ? `이미지 ${imageResult.succeeded}/${imageResult.total}장 완성 (${imageResult.failed}장 실패 — 해당 슬라이드만 재생성하세요)`
          : `이미지 ${imageResult.succeeded}/${imageResult.total}장 생성 완료`,
      );

      if (imageResult.failed > 0 && imageResult.errors[0]) {
        setGenerationError(imageResult.errors[0]);
      }
    } catch (error) {
      setGenerationError(
        error instanceof Error ? error.message : "이미지 생성 중 알 수 없는 오류가 발생했습니다.",
      );
    } finally {
      setIsGenerating(false);
      setTimeout(() => setGenerationStatus(null), 8000);
    }
  };

  const handleGenerate = async () => {
    if (generationMode === "guide" && !outlineApproved) {
      await handleGenerateOutline();
      return;
    }

    await handleGenerateSlides();
  };

  const handleApproveOutline = () => handleGenerateSlides(outline);

  let stepContent = <Step1Topic />;

  if (currentStep === 2) {
    stepContent = <Step2Content />;
  }

  if (isReviewStep) {
    stepContent = (
      <Step4Review
        errorMessage={generationError}
        noticeMessage={generationNotice}
        onApproveOutline={handleApproveOutline}
        onGenerateImages={deckRenderMode === "image-deck" ? handleGenerateImages : undefined}
        onRetryGenerate={handleGenerate}
        statusMessage={generationStatus}
      />
    );
  }

  const deckSummary = [
    { label: "AI", value: aiProviderLabels[aiProvider] },
    { label: "입력", value: inputModeLabels[inputMode] },
    { label: "포맷", value: deckFormatLabels[deckFormat] },
    { label: "생성", value: generationModeLabels[generationMode] },
    { label: "분량", value: `${slideCount}장` },
  ];

  // 구성안은 있지만 이미지가 아직 없는 슬라이드 수 (2단계 대상)
  const pendingImageCount = slides.filter(
    (slide) => deckRenderMode === "image-deck" && !slide.imageData,
  ).length;

  const isOutlinePending = generationMode === "guide" && outline.length > 0 && !outlineApproved;

  const primaryAction =
    currentStep < maxStep ? (
      <Button disabled={!canProceed || isGenerating} onClick={nextStep} size="lg" variant="default">
        다음 단계
        <svg className="ml-2" fill="none" height="15" viewBox="0 0 24 24" width="15">
          <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
        </svg>
      </Button>
    ) : isGenerating ? (
      <Button disabled size="lg" variant="ember">
        <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        {generationStatus || "생성 중..."}
      </Button>
    ) : slides.length > 0 && pendingImageCount > 0 && !isOutlinePending ? (
      <div className="flex items-center gap-2.5">
        <Button onClick={handleGenerate} size="lg" variant="secondary">
          프롬프트 다시 생성
        </Button>
        <Button onClick={handleGenerateImages} size="lg" variant="ember">
          이미지 생성 ({pendingImageCount}장 병렬)
        </Button>
      </div>
    ) : (
      <>
      {generationMode === "guide" && outlineApproved && outline.length > 0 && slides.length > 0 ? (
        <Button onClick={handleGenerateOutline} size="lg" variant="secondary">
          아웃라인 다시 생성
        </Button>
      ) : null}
      <Button onClick={handleGenerate} size="lg" variant="ember">
        {isOutlinePending
          ? "아웃라인 다시 생성"
          : generationMode === "guide" && slides.length === 0
            ? "아웃라인 생성"
            : slides.length > 0
              ? deckRenderMode === "image-deck"
                ? "프롬프트 다시 생성"
                : "슬라이드 다시 생성"
              : deckRenderMode === "image-deck"
                ? "슬라이드 프롬프트 생성"
                : "슬라이드 생성"}
      </Button>
      </>
    );

  return (
    <main className="min-h-screen lg:flex lg:h-screen lg:overflow-hidden">
      <SlideImageHydrator />

      {/* ── 다크 사이드레일 ─────────────────────────── */}
      <aside className="hidden w-[264px] flex-none flex-col bg-ink-950 text-white lg:flex">
        <div className="flex items-center gap-3 px-6 pb-8 pt-7">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[linear-gradient(135deg,#F4581C,#FF9E2C)] shadow-[0_4px_16px_rgba(244,88,28,0.4)]">
            <svg fill="none" height="17" viewBox="0 0 24 24" width="17">
              <path d="M4 17 14 3v6h6L10 23v-6H4Z" fill="#fff" />
            </svg>
          </div>
          <div>
            <p className="text-[15px] font-bold tracking-normal">SlideForge</p>
            <p className="eyebrow mt-0.5 text-white/30">AI Deck Studio</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-4">
          <StepRail
            currentStep={currentStep}
            onStepSelect={(step) => !isGenerating && setCurrentStep(step)}
            stepLabels={wizardLabels}
          />
        </nav>

        <div className="border-t border-white/8 px-6 py-5">
          <p className="eyebrow text-white/30">Deck</p>
          <dl className="mt-3 space-y-2">
            {deckSummary.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between gap-3">
                <dt className="text-xs text-white/35">{item.label}</dt>
                <dd className="truncate text-xs font-medium text-white/80">{item.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2.5">
            <span
              className={`h-1.5 w-1.5 flex-none rounded-full ${
                isGenerating
                  ? "animate-pulse bg-ember-soft"
                  : slides.length > 0
                    ? "bg-emerald-400"
                    : "bg-white/25"
              }`}
            />
            <p className="truncate text-xs text-white/60">
              {isGenerating
                ? generationStatus || "생성 중..."
                : slides.length > 0
                  ? `슬라이드 ${slides.length}장 준비됨`
                  : "아직 생성된 슬라이드 없음"}
            </p>
          </div>
        </div>
      </aside>

      {/* ── 모바일 상단바 ─────────────────────────── */}
      <div className="sticky top-0 z-30 bg-ink-950 px-4 pb-3 pt-4 text-white lg:hidden">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[linear-gradient(135deg,#F4581C,#FF9E2C)]">
              <svg fill="none" height="13" viewBox="0 0 24 24" width="13">
                <path d="M4 17 14 3v6h6L10 23v-6H4Z" fill="#fff" />
              </svg>
            </div>
            <p className="text-sm font-bold">SlideForge</p>
          </div>
          <p className="text-xs text-white/50">
            {currentStep}/{maxStep} · {wizardLabels[currentStep - 1]?.label}
          </p>
        </div>
        <StepProgress currentStep={currentStep} stepLabels={wizardLabels} />
      </div>

      {/* ── 작업 캔버스 ─────────────────────────── */}
      <section
        className="flex min-w-0 flex-1 flex-col bg-paper lg:h-screen"
        style={{ fontFamily: fontFamilyMap[font] }}
      >
        <header className="flex-none border-b border-hairline px-5 pb-5 pt-6 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="eyebrow text-ember">{currentCopy?.eyebrow ?? ""}</p>
            <ProjectFileControls title={title || "SlideForge"} />
          </div>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-balance text-2xl font-bold tracking-normal text-ink-950 sm:text-[1.75rem]">
              {currentCopy?.title ?? ""}
            </h1>
            <p className="max-w-xl text-sm leading-6 text-ink-950/55">{currentCopy?.description ?? ""}</p>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-8">{stepContent}</div>

        <footer className="flex-none border-t border-hairline bg-paper/95 px-5 py-3.5 backdrop-blur sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {generationStatus && !isGenerating ? (
                <p className="truncate text-xs text-ink-950/45">{generationStatus}</p>
              ) : (
                <p className="text-xs text-ink-950/30">
                  SlideForge · {aiProviderLabels[aiProvider]} 구독 연결
                </p>
              )}
            </div>
            <div className="flex flex-none items-center gap-2.5">
              {currentStep > 1 ? (
                <Button disabled={isGenerating} onClick={previousStep} variant="ghost">
                  이전
                </Button>
              ) : null}
              {primaryAction}
            </div>
          </div>
        </footer>
      </section>
    </main>
  );
}
