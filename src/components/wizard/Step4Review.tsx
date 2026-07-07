"use client";

import { useEffect, useState } from "react";

import { DownloadButton } from "@/components/export/DownloadButton";
import { ProjectFileControls } from "@/components/project/ProjectFileControls";
import { SlideList } from "@/components/preview/SlideList";
import { SlidePreview } from "@/components/preview/SlidePreview";
import { SlidePromptPanel } from "@/components/preview/SlidePromptPanel";
import { SpeakerNotes } from "@/components/preview/SpeakerNotes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { generateSlideImagesProgressively } from "@/lib/progressive-image-generation";
import { persistSlideImages } from "@/lib/slide-image-store";
import { regenerateSlideImageOnly } from "@/lib/regenerate-slide-image-client";
import { useSlideStore } from "@/store/useSlideStore";
import { slideTypeLabels, type FactCheckResult } from "@/types";

interface Step4ReviewProps {
  errorMessage?: string | null;
  onRetryGenerate?: () => void;
  onApproveOutline?: () => void;
  onGenerateImages?: () => void;
  statusMessage?: string | null;
}

export function Step4Review({
  errorMessage,
  onRetryGenerate,
  onApproveOutline,
  onGenerateImages,
  statusMessage,
}: Step4ReviewProps) {
  const {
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
    setSelectedSlideIndex: state.setSelectedSlideIndex,
    updateSlide: state.updateSlide,
    deleteSlide: state.deleteSlide,
    duplicateSlide: state.duplicateSlide,
    addBlankSlide: state.addBlankSlide,
    replaceSlide: state.replaceSlide,
    reorderSlides: state.reorderSlides,
  }));

  const [regenerateError, setRegenerateError] = useState<string | null>(null);
  const [isRegeneratingImage, setIsRegeneratingImage] = useState(false);
  const [isFactChecking, setIsFactChecking] = useState(false);
  const [factCheckResult, setFactCheckResult] = useState<FactCheckResult | null>(null);
  const [factCheckError, setFactCheckError] = useState<string | null>(null);
  const [isBatchRegenerating, setIsBatchRegenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [imageInstruction, setImageInstruction] = useState("");

  const selectedSlide = slides[selectedSlideIndex];
  const pendingImageCount = slides.filter((slide) => !slide.imageData).length;

  const isBusy = isRegeneratingImage || isFactChecking || isBatchRegenerating;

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

  const handleFactCheck = async () => {
    if (!selectedSlide) {
      return;
    }

    try {
      setFactCheckError(null);
      setFactCheckResult(null);
      setIsFactChecking(true);

      const response = await fetch("/api/fact-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slide: selectedSlide,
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <ProjectFileControls title={title || "SlideForge"} />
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

        {regenerateError ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {regenerateError}
          </div>
        ) : null}

        {!isGenerating && slides.length > 0 && pendingImageCount > 0 ? (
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
        ) : slides.length > 0 && selectedSlide ? (
          <div className="grid gap-5 2xl:grid-cols-[340px_minmax(0,1fr)]">
            <SlideList
              font={font}
              imageDeckMode
              imagePending={isGenerating}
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
                  <CardTitle className="text-base">이미지 재생성</CardTitle>
                  <CardDescription>
                    프롬프트를 수정하거나 비주얼 지시를 추가한 뒤 이미지를 다시 만드세요.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={isGenerating || isBusy}
                      onClick={handleRegenerateImageOnly}
                      size="sm"
                      variant="ember"
                    >
                      {isRegeneratingImage ? "이미지 생성 중..." : "이 슬라이드 이미지 재생성"}
                    </Button>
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
                </CardContent>
              </Card>
              {selectedSlide.imageData ? (
                <SlidePreview
                  font={font}
                  imageDeckMode
                  imagePending={isGenerating || isRegeneratingImage || isBatchRegenerating}
                  onDeleteSlide={deleteSlide}
                  slide={selectedSlide}
                  theme={theme}
                />
              ) : null}
              <SlidePromptPanel
                onUpdatePrompt={(prompt) => updateSlide(selectedSlide.id, { imagePrompt: prompt })}
                slide={selectedSlide}
              />
              <SpeakerNotes
                editable
                onUpdateNotes={(slideId, notes) => updateSlide(slideId, { notes })}
                slide={selectedSlide}
              />
            </div>
          </div>
        ) : generationMode === "guide" && outline.length > 0 && !outlineApproved ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-ember-line bg-ember-tint px-5 py-4">
              <p className="text-sm font-semibold text-ink-950">아웃라인 검토</p>
              <p className="mt-1 text-sm leading-6 text-ink-950/60">
                승인하면 이 구조대로 슬라이드와 이미지를 생성합니다. 수정이 필요하면 Step 2에서 스타일 지시를 바꾼 뒤 아웃라인을 다시 생성하세요.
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
                    <span className="rounded-md bg-paper-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-ink-950/55">
                      {slideTypeLabels[item.type]}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold text-ink-950">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-ink-950/55">{item.summary}</p>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-3">
              {onApproveOutline ? (
                <Button disabled={isGenerating} onClick={onApproveOutline} size="lg" variant="ember">
                  {isGenerating ? "슬라이드 생성 중..." : "아웃라인 승인 후 슬라이드 생성"}
                </Button>
              ) : null}
              {onRetryGenerate ? (
                <Button disabled={isGenerating} onClick={onRetryGenerate} variant="secondary">
                  아웃라인 다시 생성
                </Button>
              ) : null}
            </div>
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

