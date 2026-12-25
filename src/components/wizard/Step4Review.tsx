"use client";

import { useEffect, useMemo, useState } from "react";

import { DownloadButton } from "@/components/export/DownloadButton";
import { SlideList } from "@/components/preview/SlideList";
import { SlidePreview } from "@/components/preview/SlidePreview";
import { SlidePromptPanel } from "@/components/preview/SlidePromptPanel";
import { SpeakerNotes } from "@/components/preview/SpeakerNotes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fetchAIAuthStatus, getAIProviderBlockReason } from "@/lib/ai-auth-client";
import { auditDeckQuality, type DeckQualityIssue } from "@/lib/deck-quality";
import { extractTextFromSlideImage } from "@/lib/detach-slide-text-client";
import { generateSlideImagesProgressively } from "@/lib/progressive-image-generation";
import { persistSlideImages } from "@/lib/slide-image-store";
import { collectSourceNumbers } from "@/lib/source-numbers";
import { regenerateSlideWithImages } from "@/lib/regenerate-slide-client";
import { regenerateSlideImageOnly } from "@/lib/regenerate-slide-image-client";
import { useSlideStore } from "@/store/useSlideStore";
import { slideTypeLabels, type FactCheckResult, type OutlineSlide, type SlideType } from "@/types";

interface Step4ReviewProps {
  errorMessage?: string | null;
  noticeMessage?: string | null;
  onRetryGenerate?: () => void;
  onApproveOutline?: () => void;
  onGenerateImages?: () => void;
  statusMessage?: string | null;
}

export function Step4Review({
  errorMessage,
  noticeMessage,
  onRetryGenerate,
  onApproveOutline,
  onGenerateImages,
  statusMessage,
}: Step4ReviewProps) {
  const {
    aiProvider,
    content,
    deckFormat,
    deckRenderMode,
    font,
    generationMode,
    isGenerating,
    outline,
    outlineApproved,
    purpose,
    reorderSlides,
    selectedSlideIndex,
    setIsGenerating,
    setOutline,
    setSelectedSlideIndex,
    slideCount,
    slides,
    theme,
    title,
    tone,
    stylePrompt,
    visualStyle,
    updateSlide,
    deleteSlide,
    addBlankSlide,
    duplicateSlide,
    replaceSlide,
  } = useSlideStore((state) => ({
    aiProvider: state.aiProvider,
    title: state.title,
    purpose: state.purpose,
    tone: state.tone,
    stylePrompt: state.stylePrompt,
    content: state.content,
    slideCount: state.slideCount,
    theme: state.theme,
    font: state.font,
    deckFormat: state.deckFormat,
    deckRenderMode: state.deckRenderMode,
    visualStyle: state.visualStyle,
    generationMode: state.generationMode,
    outline: state.outline,
    outlineApproved: state.outlineApproved,
    slides: state.slides,
    selectedSlideIndex: state.selectedSlideIndex,
    isGenerating: state.isGenerating,
    setIsGenerating: state.setIsGenerating,
    setOutline: state.setOutline,
    setSelectedSlideIndex: state.setSelectedSlideIndex,
    updateSlide: state.updateSlide,
    deleteSlide: state.deleteSlide,
    duplicateSlide: state.duplicateSlide,
    addBlankSlide: state.addBlankSlide,
    replaceSlide: state.replaceSlide,
    reorderSlides: state.reorderSlides,
  }));

  const [regenerateError, setRegenerateError] = useState<string | null>(null);
  const [isRegeneratingText, setIsRegeneratingText] = useState(false);
  const [isRegeneratingImage, setIsRegeneratingImage] = useState(false);
  const [isFactChecking, setIsFactChecking] = useState(false);
  const [factCheckResult, setFactCheckResult] = useState<FactCheckResult | null>(null);
  const [factCheckError, setFactCheckError] = useState<string | null>(null);
  const [isBatchRegenerating, setIsBatchRegenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [imageInstruction, setImageInstruction] = useState("");
  const [isDetachingText, setIsDetachingText] = useState(false);
  const [textEditMessage, setTextEditMessage] = useState<string | null>(null);

  const selectedSlide = slides[selectedSlideIndex];
  const pendingImageCount = slides.filter(
    (slide) => deckRenderMode === "image-deck" && !slide.imageData,
  ).length;
  const completedImageCount = slides.filter((slide) => slide.imageData).length;
  const textOverlayCount = slides.filter((slide) => slide.textOverlayMode).length;
  const sourceNumbers = useMemo(
    () => (content.trim() ? collectSourceNumbers([title, purpose, content].join("\n")) : null),
    [content, purpose, title],
  );
  const qualityAudit = useMemo(
    () => auditDeckQuality(slides, deckRenderMode, sourceNumbers),
    [deckRenderMode, slides, sourceNumbers],
  );
  const visibleIssueCount = Math.max(5, qualityAudit.numberIssueCount ?? 0);
  const isOutlinePending = generationMode === "guide" && outline.length > 0 && !outlineApproved;
  const isOutlineReady = outline.every(
    (item) => item.title.trim().length > 0 && item.summary.trim().length > 0,
  );

  const isBusy =
    isRegeneratingText ||
    isRegeneratingImage ||
    isFactChecking ||
    isBatchRegenerating ||
    isDetachingText;

  const editableOutlineTypes: SlideType[] = [
    "title",
    "section",
    "content",
    "comparison",
    "chart",
    "kpi",
    "image_content",
    "summary",
  ];

  useEffect(() => {
    setFactCheckResult(null);
    setFactCheckError(null);
  }, [selectedSlide?.id]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!selectedSlide || isGenerating || isBusy) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const isEditing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (isEditing) {
        return;
      }

      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        event.preventDefault();
        setSelectedSlideIndex(Math.min(selectedSlideIndex + 1, slides.length - 1));
      }

      if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        event.preventDefault();
        setSelectedSlideIndex(Math.max(selectedSlideIndex - 1, 0));
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") {
        event.preventDefault();
        duplicateSlide(selectedSlide.id);
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n") {
        event.preventDefault();
        addBlankSlide(selectedSlide.id);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    addBlankSlide,
    duplicateSlide,
    isBusy,
    isGenerating,
    selectedSlide,
    selectedSlideIndex,
    setSelectedSlideIndex,
    slides.length,
  ]);

  const handleRegenerateImageOnly = async () => {
    if (!selectedSlide) {
      return;
    }

    try {
      setRegenerateError(null);
      setIsRegeneratingImage(true);
      setIsGenerating(true);

      const updated = await regenerateSlideImageOnly({
        slide: selectedSlide,
        deckTitle: title || "프레젠테이션",
        visualStyle,
        theme,
        deckFormat,
        deckRenderMode: "image-deck",
        stylePrompt,
        purpose,
        tone,
        content,
        imageInstruction: imageInstruction.trim() || undefined,
      });

      replaceSlide(updated);
      void persistSlideImages([updated]);
    } catch (error) {
      setRegenerateError(error instanceof Error ? error.message : "이미지 재생성 실패");
    } finally {
      setIsRegeneratingImage(false);
      setIsGenerating(false);
    }
  };

  const handleUpdateOutlineItem = (
    slideNumber: number,
    updates: Partial<Pick<OutlineSlide, "type" | "title" | "summary">>,
  ) => {
    setOutline(
      outline.map((item) =>
        item.slideNumber === slideNumber
          ? {
              ...item,
              ...updates,
            }
          : item,
      ),
    );
  };

  const handleRegenerateSlideText = async () => {
    if (!selectedSlide) {
      return;
    }

    try {
      setRegenerateError(null);
      setTextEditMessage(null);

      const authStatus = await fetchAIAuthStatus();
      const authBlockReason = getAIProviderBlockReason(authStatus, aiProvider);

      if (authBlockReason) {
        throw new Error(authBlockReason);
      }

      setIsRegeneratingText(true);
      setIsGenerating(true);

      const slideIssues = qualityAudit.issues
        .filter((issue) => issue.slideNumber === selectedSlide.slideNumber)
        .map((issue) => `- ${issue.title}: ${issue.detail}`)
        .join("\n");
      const updated = await regenerateSlideWithImages({
        aiProvider,
        slide: selectedSlide,
        deckTitle: title || "프레젠테이션",
        purpose,
        tone,
        preferredLayoutType: selectedSlide.type,
        visualStyle,
        theme,
        deckFormat,
        deckRenderMode,
        stylePrompt,
        content,
        instruction: [
          "프로 품질 체크에서 지적된 항목을 해결하라.",
          "액션 타이틀, 1문장 subtitle, 구체적인 3~6개 bullet, 근거/가정/리스크가 보이는 notes를 강화하라.",
          deckRenderMode === "image-deck"
            ? "이미지 프롬프트는 카드 본문 22~26pt 느낌, 작은 캡션 금지, JSON 텍스트 전부 렌더 지시를 포함하라."
            : "편집형 PPT에 맞게 imagePrompt는 비우고 네이티브 텍스트·카드·차트 구조만 설계하라.",
          slideIssues ? `현재 감지된 이슈:\n${slideIssues}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
      });

      replaceSlide(updated);

      if (updated.imageData) {
        void persistSlideImages([updated]);
      }
    } catch (error) {
      setRegenerateError(error instanceof Error ? error.message : "슬라이드 보강 실패");
    } finally {
      setIsRegeneratingText(false);
      setIsGenerating(false);
    }
  };

  const handleEnableTextOverlay = (fromImageOcr = false) => {
    if (!selectedSlide?.imageData) {
      return;
    }

    updateSlide(selectedSlide.id, { textOverlayMode: true });
    setTextEditMessage(
      fromImageOcr
        ? "이미지에서 읽은 텍스트로 편집 모드를 켰습니다. 수정 후 이미지 재생성으로 반영하세요."
        : "텍스트 편집 모드입니다. 슬라이드에서 직접 수정하거나 아래 노트·프롬프트를 조정한 뒤 이미지를 다시 만드세요.",
    );
  };

  const handleSyncTextFromImage = async () => {
    if (!selectedSlide?.imageData) {
      return;
    }

    try {
      setTextEditMessage(null);
      setIsDetachingText(true);
      const extracted = await extractTextFromSlideImage(selectedSlide.imageData);
      updateSlide(selectedSlide.id, {
        title: extracted.title || selectedSlide.title,
        subtitle: extracted.subtitle || selectedSlide.subtitle,
        bullets: extracted.bullets.length > 0 ? extracted.bullets : selectedSlide.bullets,
        textOverlayMode: true,
      });
      setTextEditMessage("이미지의 글자를 읽어 편집 필드에 넣었습니다. 확인 후 수정하세요.");
    } catch (error) {
      setTextEditMessage(error instanceof Error ? error.message : "텍스트 추출 실패");
    } finally {
      setIsDetachingText(false);
    }
  };

  const handleDisableTextOverlay = () => {
    if (!selectedSlide) {
      return;
    }

    updateSlide(selectedSlide.id, { textOverlayMode: false });
    setTextEditMessage(null);
  };

  const handleEnableTextOverlayAll = () => {
    slides
      .filter((slide) => slide.imageData)
      .forEach((slide) => updateSlide(slide.id, { textOverlayMode: true }));
    setTextEditMessage("모든 완성 슬라이드를 텍스트 편집 모드로 전환했습니다. PPT 내보내기 시 편집 가능한 글자로 저장됩니다.");
  };

  const handleFactCheck = async () => {
    if (!selectedSlide) {
      return;
    }

    try {
      setFactCheckError(null);
      setFactCheckResult(null);
      const authStatus = await fetchAIAuthStatus();
      const authBlockReason = getAIProviderBlockReason(authStatus, aiProvider);

      if (authBlockReason) {
        throw new Error(authBlockReason);
      }

      setIsFactChecking(true);

      const response = await fetch("/api/fact-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aiProvider,
          slide: {
            ...selectedSlide,
            imageData: undefined,
          },
          sourceContent: content,
          deckTitle: title || "프레젠테이션",
        }),
      });

      const data = (await response.json()) as FactCheckResult & { error?: string };

      if (!response.ok) {
        throw new Error(data.error || "팩트체크에 실패했습니다.");
      }

      setFactCheckResult(data);
    } catch (error) {
      setFactCheckError(error instanceof Error ? error.message : "팩트체크 실패");
    } finally {
      setIsFactChecking(false);
    }
  };

  const handleDuplicateSlide = () => {
    if (!selectedSlide) {
      return;
    }

    duplicateSlide(selectedSlide.id);
  };

  const handleBatchRegenerateImages = async () => {
    if (slides.length === 0) {
      return;
    }

    const targetIds = slides.map((slide) => slide.id);

    if (targetIds.length === 0) {
      setRegenerateError("이미지를 재생성할 슬라이드가 없습니다.");
      return;
    }

    try {
      setRegenerateError(null);
      setIsBatchRegenerating(true);
      setIsGenerating(true);
      setBatchProgress(`0/${targetIds.length}`);

      const targets = slides.filter((slide) => targetIds.includes(slide.id));
      const result = await generateSlideImagesProgressively({
        slides: targets,
        deckTitle: title || "프레젠테이션",
        visualStyle,
        theme,
        deckFormat,
        deckRenderMode: "image-deck",
        stylePrompt,
        purpose,
        tone,
        content,
        concurrency: 3,
        onSlideDone: (updated) => {
          replaceSlide(updated);
          void persistSlideImages([updated]);
        },
        onProgress: (done, total) => setBatchProgress(`${done}/${total}`),
      });

      if (result.failed > 0 && result.errors[0]) {
        setRegenerateError(`${result.failed}장 실패: ${result.errors[0]}`);
      }
    } catch (error) {
      setRegenerateError(error instanceof Error ? error.message : "일괄 이미지 재생성 실패");
    } finally {
      setIsBatchRegenerating(false);
      setIsGenerating(false);
      setTimeout(() => setBatchProgress(null), 4000);
    }
  };

  const renderQualityIssue = (issue: DeckQualityIssue, index: number) => {
    const slideIndex = issue.slideNumber
      ? slides.findIndex((slide) => slide.slideNumber === issue.slideNumber)
      : -1;
    const isCritical = issue.severity === "critical";
    const className = isCritical
      ? "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-950"
      : "rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950";
    const interactiveClassName = isCritical
      ? `${className} w-full text-left transition hover:border-red-300 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-300`
      : `${className} w-full text-left transition hover:border-amber-300 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-300`;
    const contentNode = (
      <>
        <p className="flex flex-wrap items-center gap-1.5 font-semibold">
          <span>{issue.slideNumber ? `${issue.slideNumber}장 · ` : ""}{issue.title}</span>
          <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px]">
            {isCritical ? "수정 우선" : "보완"}
          </span>
        </p>
        <p className={`mt-0.5 leading-5 ${isCritical ? "text-red-900/75" : "text-amber-900/75"}`}>{issue.detail}</p>
      </>
    );

    if (slideIndex < 0) {
      return (
        <div className={className} key={`${issue.title}-${issue.slideNumber ?? "deck"}-${index}`}>
          {contentNode}
        </div>
      );
    }

    return (
      <button
        className={interactiveClassName}
        key={`${issue.title}-${issue.slideNumber ?? "deck"}-${index}`}
        onClick={() => setSelectedSlideIndex(slideIndex)}
        type="button"
      >
        {contentNode}
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-hairline bg-white px-3 py-1 text-xs font-medium tabular-nums text-ink-950/55">
            설정 {slideCount}장{slides.length > 0 ? ` · 생성 ${slides.length}장` : ""}
          </span>
        </div>
        {slides.length > 0 ? (
          <DownloadButton
            deckRenderMode={deckRenderMode}
            font={font}
            slides={slides}
            theme={theme}
            title={title || "HRKIM_Presentation"}
          />
        ) : null}
      </div>

      <div className="space-y-5">
        {slides.length > 0 ? (
          <div className="rounded-xl border border-hairline bg-white px-5 py-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink-950">프로 품질 체크</p>
                  <span className="rounded-full bg-ink-950 px-2.5 py-1 text-xs font-bold text-white">
                    {qualityAudit.grade}
                  </span>
                  <span className="rounded-full bg-paper-soft px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-950/60">
                    {qualityAudit.score}/100
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-ink-950/60">{qualityAudit.summary}</p>
                {qualityAudit.strengths.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {qualityAudit.strengths.map((item) => (
                      <span
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800"
                        key={item}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
              {qualityAudit.issues.length > 0 ? (
                <div className="grid min-w-0 gap-2 lg:w-[48%]">
                  {qualityAudit.issues.slice(0, visibleIssueCount).map(renderQualityIssue)}
                  {qualityAudit.issues.length > visibleIssueCount ? (
                    <p className="text-xs text-ink-950/45">
                      외 {qualityAudit.issues.length - visibleIssueCount}개 항목은 슬라이드별로 수정하면서 줄이면 됩니다.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {errorMessage ? (
          <div className="flex flex-col gap-4 rounded-xl border border-red-200 bg-red-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm leading-6 text-red-700">{errorMessage}</p>
            {onRetryGenerate ? (
              <Button disabled={isGenerating} onClick={onRetryGenerate} variant="secondary">
                다시 생성
              </Button>
            ) : null}
          </div>
        ) : null}

        {noticeMessage && !isGenerating ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900" role="status">
            {noticeMessage}
          </div>
        ) : null}

        {regenerateError ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {regenerateError}
          </div>
        ) : null}

        {deckRenderMode === "image-deck" &&
        !isGenerating &&
        completedImageCount > 0 &&
        pendingImageCount === 0 ? (
          <div className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink-950">텍스트 편집 (PowerPoint 그림 편집과 유사)</p>
              <p className="mt-0.5 text-sm leading-6 text-ink-950/60">
                이미지 위에 편집 가능한 글자 레이어를 올립니다. 수정 후 「이미지 재생성」으로 반영하거나, PPT로 내보내면
                텍스트를 PowerPoint에서 직접 고칠 수 있습니다.
                {textOverlayCount > 0 ? ` (${textOverlayCount}장 편집 모드)` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={isBusy || !selectedSlide?.imageData}
                onClick={() => handleEnableTextOverlay(false)}
                size="sm"
                variant="secondary"
              >
                이 슬라이드 텍스트 편집
              </Button>
              <Button disabled={isBusy} onClick={handleEnableTextOverlayAll} size="sm" variant="secondary">
                전체 편집 모드
              </Button>
            </div>
          </div>
        ) : null}

        {textEditMessage ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">{textEditMessage}</div>
        ) : null}

        {deckRenderMode === "image-deck" &&
        !isGenerating &&
        slides.length > 0 &&
        pendingImageCount > 0 ? (
          <div className="flex flex-col gap-3 rounded-xl border border-ember-line bg-ember-tint px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink-950">프롬프트 검토 단계</p>
              <p className="mt-0.5 text-sm leading-6 text-ink-950/60">
                장별 이미지 프롬프트를 확인·수정하세요. 준비가 되면 남은 {pendingImageCount}장의
                이미지를 병렬로 생성합니다.
              </p>
            </div>
            {onGenerateImages ? (
              <Button className="flex-none" onClick={onGenerateImages} variant="ember">
                이미지 생성 ({pendingImageCount}장 병렬)
              </Button>
            ) : null}
          </div>
        ) : null}

        {isGenerating && slides.length === 0 ? (
          <div className="grid gap-5 2xl:grid-cols-[340px_minmax(0,1fr)]">
            <div className="rounded-xl border border-hairline bg-white p-4">
              <div className="mb-4 h-4 w-24 animate-pulse rounded-full bg-paper-soft" />
              <div className="space-y-3">
                {[1, 2, 3, 4].map((item) => (
                  <div key={item} className="rounded-xl border border-hairline bg-white p-3">
                    <div className="mb-3 h-4 w-28 animate-pulse rounded-full bg-paper-soft" />
                    <div className="aspect-[16/9] animate-pulse rounded-lg bg-paper-soft" />
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-hairline bg-white p-5 sm:p-6">
              <div className="aspect-[16/9] animate-pulse rounded-xl bg-paper-soft" />
              <div className="mt-5 h-5 w-56 animate-pulse rounded-full bg-paper-soft" />
              <div className="mt-3 h-4 w-full animate-pulse rounded-full bg-paper-soft" />
              <div className="mt-2 h-4 w-5/6 animate-pulse rounded-full bg-paper-soft" />
              <p className="mt-6 flex items-center gap-2 text-sm font-medium text-ink-950/55">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" />
                {statusMessage || "AI가 슬라이드를 구조화하고 있습니다..."}
              </p>
            </div>
          </div>
        ) : slides.length > 0 && selectedSlide && !isOutlinePending ? (
          <div className="grid gap-5 2xl:grid-cols-[340px_minmax(0,1fr)]">
            <SlideList
              font={font}
              imageDeckMode={deckRenderMode === "image-deck"}
              imagePending={deckRenderMode === "image-deck" && isGenerating}
              onDeleteSlide={deleteSlide}
              onReorderSlides={reorderSlides}
              onSelectSlide={setSelectedSlideIndex}
              selectedSlideIndex={selectedSlideIndex}
              slides={slides}
              theme={theme}
            />
            <div className="space-y-5">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    {deckRenderMode === "image-deck" ? "이미지 재생성" : "슬라이드 편집 도구"}
                  </CardTitle>
                  <CardDescription>
                    {deckRenderMode === "image-deck"
                      ? "프롬프트를 수정하거나 비주얼 지시를 추가한 뒤 이미지를 다시 만드세요."
                      : "내용을 직접 편집하고, 슬라이드를 추가·복제하거나 근거를 확인하세요."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={isGenerating || isBusy}
                      onClick={handleRegenerateSlideText}
                      size="sm"
                      variant="ember"
                    >
                      {isRegeneratingText ? "보강 중..." : "이 슬라이드 프로 보강"}
                    </Button>
                    {deckRenderMode === "image-deck" ? (
                      <Button
                        disabled={isGenerating || isBusy}
                        onClick={handleRegenerateImageOnly}
                        size="sm"
                        variant="ember"
                      >
                        {isRegeneratingImage ? "이미지 생성 중..." : "이 슬라이드 이미지 재생성"}
                      </Button>
                    ) : null}
                    {deckRenderMode === "image-deck" &&
                    selectedSlide.imageData &&
                    !selectedSlide.textOverlayMode ? (
                      <Button
                        disabled={isGenerating || isBusy}
                        onClick={() => handleEnableTextOverlay(false)}
                        size="sm"
                        variant="secondary"
                      >
                        텍스트 편집 모드
                      </Button>
                    ) : null}
                    {deckRenderMode === "image-deck" && selectedSlide.textOverlayMode ? (
                      <>
                        <Button
                          disabled={isGenerating || isBusy}
                          onClick={handleSyncTextFromImage}
                          size="sm"
                          variant="secondary"
                        >
                          {isDetachingText ? "텍스트 읽는 중..." : "이미지에서 텍스트 가져오기"}
                        </Button>
                        <Button
                          disabled={isGenerating || isBusy}
                          onClick={handleDisableTextOverlay}
                          size="sm"
                          variant="ghost"
                        >
                          이미지 합성 모드
                        </Button>
                      </>
                    ) : null}
                    <Button
                      disabled={isGenerating || isBusy}
                      onClick={() => addBlankSlide(selectedSlide.id)}
                      size="sm"
                      variant="outline"
                    >
                      슬라이드 추가
                    </Button>
                    <Button
                      disabled={isGenerating || isBusy}
                      onClick={handleDuplicateSlide}
                      size="sm"
                      variant="outline"
                    >
                      슬라이드 복제 (Ctrl+D)
                    </Button>
                    {deckRenderMode === "image-deck" ? (
                      <Button
                        disabled={isGenerating || isBusy}
                        onClick={handleBatchRegenerateImages}
                        size="sm"
                        variant="outline"
                      >
                        {isBatchRegenerating
                          ? `일괄 이미지 ${batchProgress || "..."}`
                          : "전체 이미지 일괄 재생성"}
                      </Button>
                    ) : null}
                    <Button
                      disabled={isGenerating || isBusy}
                      onClick={handleFactCheck}
                      size="sm"
                      variant="outline"
                    >
                      {isFactChecking ? "검증 중..." : "팩트체크"}
                    </Button>
                  </div>
                  {factCheckError ? (
                    <p className="text-sm text-red-600">{factCheckError}</p>
                  ) : null}
                  {factCheckResult ? (
                    <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-sm">
                      <p className="font-semibold text-sky-900">
                        신뢰도:{" "}
                        {factCheckResult.confidence === "high"
                          ? "높음"
                          : factCheckResult.confidence === "low"
                            ? "낮음"
                            : "보통"}
                      </p>
                      {factCheckResult.warnings.length > 0 ? (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">주의</p>
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-700">
                            {factCheckResult.warnings.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {factCheckResult.suggestions.length > 0 ? (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">수정 제안</p>
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-700">
                            {factCheckResult.suggestions.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {factCheckResult.warnings.length === 0 && factCheckResult.suggestions.length === 0 ? (
                        <p className="text-slate-600">특별한 문제가 발견되지 않았습니다.</p>
                      ) : null}
                    </div>
                  ) : null}
                  {deckRenderMode === "image-deck" ? (
                    <div className="space-y-2 rounded-xl border border-ember-line bg-ember-tint p-3">
                      <Label htmlFor="image-instruction">비주얼 수정 지시 (선택)</Label>
                      <Textarea
                        className="min-h-[72px] bg-white text-sm"
                        id="image-instruction"
                        onChange={(event) => setImageInstruction(event.target.value)}
                        placeholder="예: 더 밝은 톤, 사람 실루엣 추가, 차트를 도넛형으로, 텍스트를 더 크게"
                        rows={2}
                        value={imageInstruction}
                      />
                      <p className="text-xs text-ink-950/55">
                        아래 프롬프트에 지시를 덧붙여 이 슬라이드 이미지를 다시 만듭니다.
                      </p>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
              <SlidePreview
                editable={deckRenderMode === "editable" || Boolean(selectedSlide.textOverlayMode)}
                font={font}
                imageDeckMode={
                  deckRenderMode === "image-deck" && !selectedSlide.textOverlayMode
                }
                imagePending={
                  deckRenderMode === "image-deck" &&
                  (isGenerating || isRegeneratingImage || isBatchRegenerating)
                }
                onDeleteSlide={deleteSlide}
                onUpdateSlide={updateSlide}
                slide={selectedSlide}
                theme={theme}
              />
              {deckRenderMode === "image-deck" ? (
                <SlidePromptPanel
                  onUpdatePrompt={(prompt) => updateSlide(selectedSlide.id, { imagePrompt: prompt })}
                  slide={selectedSlide}
                />
              ) : null}
              <SpeakerNotes
                editable
                onUpdateNotes={(slideId, notes) => updateSlide(slideId, { notes })}
                onUpdateSourceRefs={(slideId, sourceRefs) => updateSlide(slideId, { sourceRefs })}
                slide={selectedSlide}
              />
            </div>
          </div>
        ) : isOutlinePending ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-ember-line bg-ember-tint px-5 py-4">
              <p className="text-sm font-semibold text-ink-950">아웃라인 검토</p>
              <p className="mt-1 text-sm leading-6 text-ink-950/60">
                타입·제목·요약을 바로 고친 뒤 승인하면 이 구조대로 슬라이드를 생성합니다.
                {slides.length > 0 ? ` 승인하기 전까지 지금 슬라이드 ${slides.length}장은 그대로 남아 있습니다.` : ""}
              </p>
            </div>
            <ol className="space-y-2.5">
              {outline.map((item) => (
                <li
                  key={item.slideNumber}
                  className="rounded-xl border border-hairline bg-white px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="eyebrow text-ink-950/35">#{item.slideNumber}</span>
                    <select
                      aria-label={`아웃라인 ${item.slideNumber} 타입`}
                      className="rounded-md border border-hairline bg-paper-soft px-2 py-1 text-[11px] font-semibold text-ink-950/70"
                      onChange={(event) =>
                        handleUpdateOutlineItem(item.slideNumber, {
                          type: event.target.value as SlideType,
                        })
                      }
                      value={item.type}
                    >
                      {editableOutlineTypes.map((type) => (
                        <option key={type} value={type}>
                          {slideTypeLabels[type]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    aria-label={`아웃라인 ${item.slideNumber} 제목`}
                    className="mt-2 h-10 border-hairline bg-white font-semibold"
                    onChange={(event) =>
                      handleUpdateOutlineItem(item.slideNumber, { title: event.target.value })
                    }
                    value={item.title}
                  />
                  <Textarea
                    aria-label={`아웃라인 ${item.slideNumber} 요약`}
                    className="mt-2 min-h-[78px] border-hairline bg-white text-sm leading-6"
                    onChange={(event) =>
                      handleUpdateOutlineItem(item.slideNumber, { summary: event.target.value })
                    }
                    rows={3}
                    value={item.summary}
                  />
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-3">
              {onApproveOutline ? (
                <Button
                  disabled={isGenerating || !isOutlineReady}
                  onClick={onApproveOutline}
                  size="lg"
                  variant="ember"
                >
                  {isGenerating ? "슬라이드 생성 중..." : "아웃라인 승인 후 슬라이드 생성"}
                </Button>
              ) : null}
              {onRetryGenerate ? (
                <Button disabled={isGenerating} onClick={onRetryGenerate} variant="secondary">
                  아웃라인 다시 생성
                </Button>
              ) : null}
            </div>
            {!isOutlineReady ? (
              <p className="text-sm text-red-600">모든 아웃라인 항목의 제목과 요약을 입력해야 승인할 수 있습니다.</p>
            ) : null}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-ink-950/15 bg-white/60 px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#F4581C,#FF9E2C)] shadow-[0_8px_24px_rgba(244,88,28,0.35)]">
              <svg fill="none" height="22" viewBox="0 0 24 24" width="22">
                <path d="M4 17 14 3v6h6L10 23v-6H4Z" fill="#fff" />
              </svg>
            </div>
            <p className="mt-5 text-base font-semibold text-ink-950">아직 생성된 슬라이드가 없습니다</p>
            <p className="mt-2 text-sm leading-6 text-ink-950/50">
              {generationMode === "guide"
                ? "아웃라인을 만들어 구조를 먼저 확인한 뒤 슬라이드를 생성합니다."
                : "생성을 시작하면 편집 가능한 결과가 이 화면에 표시됩니다."}
            </p>
            {onRetryGenerate ? (
              <Button className="mt-6" onClick={onRetryGenerate} size="lg" variant="ember">
                {generationMode === "guide" ? "아웃라인 생성" : "슬라이드 생성"}
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
