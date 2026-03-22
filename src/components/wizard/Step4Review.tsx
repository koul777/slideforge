"use client";

import { DownloadButton } from "@/components/export/DownloadButton";
import { SlideList } from "@/components/preview/SlideList";
import { SlidePreview } from "@/components/preview/SlidePreview";
import { SpeakerNotes } from "@/components/preview/SpeakerNotes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSlideStore } from "@/store/useSlideStore";

interface Step4ReviewProps {
  errorMessage?: string | null;
  onRetryGenerate?: () => void;
}

export function Step4Review({ errorMessage, onRetryGenerate }: Step4ReviewProps) {
  const {
    font,
    isGenerating,
    reorderSlides,
    selectedSlideIndex,
    setSelectedSlideIndex,
    slideCount,
    slides,
    theme,
    title,
    updateSlide,
    deleteSlide,
  } = useSlideStore((state) => ({
    title: state.title,
    slideCount: state.slideCount,
    theme: state.theme,
    font: state.font,
    slides: state.slides,
    selectedSlideIndex: state.selectedSlideIndex,
    isGenerating: state.isGenerating,
    setSelectedSlideIndex: state.setSelectedSlideIndex,
    updateSlide: state.updateSlide,
    deleteSlide: state.deleteSlide,
    reorderSlides: state.reorderSlides,
  }));

  const selectedSlide = slides[selectedSlideIndex];

  return (
    <Card className="border-slate-200/80 bg-white/95">
      <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>생성 결과</CardTitle>
          <CardDescription>
            슬라이드 제목과 bullet을 수정하고, 순서를 바꾼 뒤, 최종 PPT로 내려받을 수 있습니다. 장수는 사용자가 정한 값을 그대로 유지한 채 정보 밀도만 조정합니다.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
            기본 설정 {slideCount}장
          </span>
          {slides.length > 0 ? (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
              생성 결과 {slides.length}장
            </span>
          ) : null}
          {slides.length > 0 ? (
            <DownloadButton font={font} slides={slides} theme={theme} title={title || "HRKIM_Presentation"} />
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {errorMessage ? (
          <div className="flex flex-col gap-4 rounded-[24px] border border-rose-200 bg-rose-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm leading-6 text-rose-700">{errorMessage}</p>
            {onRetryGenerate ? (
              <Button disabled={isGenerating} onClick={onRetryGenerate} variant="secondary">
                다시 생성
              </Button>
            ) : null}
          </div>
        ) : null}

        {isGenerating ? (
          <div className="grid gap-5 2xl:grid-cols-[340px_minmax(0,1fr)]">
            <div className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
              <div className="mb-4 h-4 w-24 animate-pulse rounded-full bg-slate-200" />
              <div className="space-y-3">
                {[1, 2, 3, 4].map((item) => (
                  <div key={item} className="rounded-[24px] border border-slate-200 bg-white p-3">
                    <div className="mb-3 h-4 w-28 animate-pulse rounded-full bg-slate-200" />
                    <div className="aspect-[16/9] animate-pulse rounded-[18px] bg-slate-200" />
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[32px] border border-slate-200 bg-slate-50/80 p-5 sm:p-6">
              <div className="aspect-[16/9] animate-pulse rounded-[28px] bg-slate-200" />
              <div className="mt-5 h-5 w-56 animate-pulse rounded-full bg-slate-200" />
              <div className="mt-3 h-4 w-full animate-pulse rounded-full bg-slate-200" />
              <div className="mt-2 h-4 w-5/6 animate-pulse rounded-full bg-slate-200" />
              <p className="mt-6 text-sm font-medium text-slate-500">AI가 슬라이드를 구조화하고 있습니다...</p>
            </div>
          </div>
        ) : slides.length > 0 && selectedSlide ? (
          <div className="grid gap-5 2xl:grid-cols-[340px_minmax(0,1fr)]">
            <SlideList
              font={font}
              onDeleteSlide={deleteSlide}
              onReorderSlides={reorderSlides}
              onSelectSlide={setSelectedSlideIndex}
              selectedSlideIndex={selectedSlideIndex}
              slides={slides}
              theme={theme}
            />
            <div className="space-y-5">
              <SlidePreview
                editable
                font={font}
                onDeleteSlide={deleteSlide}
                onUpdateSlide={updateSlide}
                slide={selectedSlide}
                theme={theme}
              />
              <SpeakerNotes slide={selectedSlide} />
            </div>
          </div>
        ) : (
          <div className="rounded-[28px] border border-dashed border-slate-300 bg-[radial-gradient(circle_at_top_left,rgba(148,163,184,0.12),transparent_30%),rgba(248,250,252,0.88)] px-6 py-12 text-center">
            <p className="text-base font-semibold text-slate-900">아직 생성된 슬라이드가 없습니다.</p>
            <p className="mt-3 text-sm leading-7 text-slate-500">
              하단의 <span className="font-semibold text-slate-700">슬라이드 생성하기</span> 버튼을 누르면 편집 가능한 결과가 이 화면에 표시됩니다.
            </p>
            {onRetryGenerate ? (
              <Button className="mt-6" onClick={onRetryGenerate} size="lg">
                슬라이드 생성하기
              </Button>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

