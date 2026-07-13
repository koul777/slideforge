"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { AIProviderLogin } from "@/components/wizard/AIProviderLogin";
import { cn } from "@/lib/utils";
import { OptionCard, SectionLabel } from "@/components/wizard/OptionCard";
import { useSlideStore } from "@/store/useSlideStore";
import {
  deckFormatDescriptions,
  deckFormatLabels,
  deckRenderModeLabels,
  generationModeDescriptions,
  generationModeLabels,
  inputModeDescriptions,
  inputModeLabels,
  toneOptions,
  type DeckFormat,
  type GenerationMode,
  type InputMode,
} from "@/types";

const quickSlideCounts = [6, 8, 10, 12, 15];

export function Step1Topic() {
  const {
    content,
    inputMode,
    purpose,
    setContent,
    setInputMode,
    setPurpose,
    setSlideCount,
    setTitle,
    setTone,
    slideCount,
    title,
    tone,
    deckFormat,
    deckRenderMode,
    generationMode,
    setDeckFormat,
    setDeckRenderMode,
    setGenerationMode,
  } = useSlideStore((state) => ({
    inputMode: state.inputMode,
    content: state.content,
    title: state.title,
    purpose: state.purpose,
    tone: state.tone,
    slideCount: state.slideCount,
    deckFormat: state.deckFormat,
    deckRenderMode: state.deckRenderMode,
    generationMode: state.generationMode,
    setInputMode: state.setInputMode,
    setContent: state.setContent,
    setTitle: state.setTitle,
    setPurpose: state.setPurpose,
    setTone: state.setTone,
    setSlideCount: state.setSlideCount,
    setDeckFormat: state.setDeckFormat,
    setDeckRenderMode: state.setDeckRenderMode,
    setGenerationMode: state.setGenerationMode,
  }));

  const isDirectText = inputMode === "direct-text";
  const contentLength = content.trim().length;

  return (
    <div className="mx-auto grid max-w-5xl gap-8 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:gap-10">
      <div className="xl:col-span-2">
        <AIProviderLogin />
      </div>

      {/* ── 좌: 주제 ── */}
      <div className="space-y-7">
        <div className="space-y-3">
          <SectionLabel>Topic</SectionLabel>
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-ink-950" htmlFor="presentation-title">
              프레젠테이션 주제
            </Label>
            <Input
              className="h-14 rounded-xl border-hairline bg-white px-4 text-lg font-medium placeholder:text-ink-950/25 focus-visible:ring-ember"
              id="presentation-title"
              onChange={(event) => setTitle(event.target.value)}
              placeholder="예: 공공기관 HR에 생성형 AI를 도입하는 실행 전략"
              value={title}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-ink-950" htmlFor="presentation-purpose">
              대상 · 목적 <span className="font-normal text-ink-950/40">(선택)</span>
            </Label>
            <Textarea
              className="min-h-[110px] rounded-xl border-hairline bg-white text-[15px] leading-6 placeholder:text-ink-950/25 focus-visible:ring-ember"
              id="presentation-purpose"
              onChange={(event) => setPurpose(event.target.value)}
              placeholder="누가 볼 발표인지, 어떤 결론으로 끝나야 하는지 적어 두면 초안이 더 정확해집니다."
              rows={4}
              value={purpose}
            />
          </div>
        </div>

        <div className="space-y-3">
          <SectionLabel>Source</SectionLabel>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(["ai-generate", "direct-text"] as InputMode[]).map((mode) => (
              <OptionCard
                key={mode}
                active={inputMode === mode}
                description={inputModeDescriptions[mode]}
                onSelect={() => setInputMode(mode)}
                title={inputModeLabels[mode]}
              />
            ))}
          </div>
        </div>

        {isDirectText ? (
          <div className="space-y-3">
            <SectionLabel>원문</SectionLabel>
            <div className="rounded-xl border border-ember-line bg-ember-tint/40 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <Label className="text-sm font-semibold text-ink-950" htmlFor="step1-source-text">
                  발표 원문 / 자료 / 초안 <span className="text-ember">(필수)</span>
                </Label>
                <span className="text-xs tabular-nums text-ink-950/45">
                  {contentLength.toLocaleString("ko-KR")}자
                </span>
              </div>
              <p className="mt-1 text-[13px] leading-5 text-ink-950/55">
                보고서, 강의록, 기사, 메모를 그대로 붙여 넣으세요. 선택한 구독형 AI가 {slideCount}장 슬라이드로
                재구성합니다.
              </p>
              <Textarea
                autoFocus
                className="mt-3 min-h-[220px] border-hairline bg-white text-[15px] leading-7 focus-visible:ring-ember lg:min-h-[280px]"
                id="step1-source-text"
                onChange={(event) => setContent(event.target.value)}
                placeholder="여기에 긴 글을 붙여 넣으세요.&#10;&#10;예:&#10;[서론]&#10;...&#10;&#10;[본론 1]&#10;...&#10;&#10;[결론]&#10;..."
                rows={12}
                value={content}
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* ── 우: 옵션 ── */}
      <div className="space-y-7">
        <div className="space-y-3">
          <SectionLabel>Output</SectionLabel>
          <OptionCard
            active={deckRenderMode === "editable"}
            compact
            description="텍스트·도형·차트를 바로 편집합니다. 외부 이미지 API를 호출하지 않아 별도 API 비용이 없습니다."
            onSelect={() => setDeckRenderMode("editable")}
            title={`${deckRenderModeLabels.editable} (API 비용 없음)`}
          />
        </div>

        <div className="space-y-3">
          <SectionLabel>Tone</SectionLabel>
          <div className="grid grid-cols-2 gap-2">
            {toneOptions.map((option) => (
              <OptionCard
                key={option.value}
                active={tone === option.value}
                compact
                description={option.description}
                onSelect={() => setTone(option.value)}
                title={option.label}
              />
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <SectionLabel>Format</SectionLabel>
          <div className="grid grid-cols-2 gap-2">
            {(["presenter", "detailed"] as DeckFormat[]).map((format) => (
              <OptionCard
                key={format}
                active={deckFormat === format}
                compact
                description={deckFormatDescriptions[format]}
                onSelect={() => setDeckFormat(format)}
                title={deckFormatLabels[format]}
              />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(["quick", "guide"] as GenerationMode[]).map((mode) => (
              <OptionCard
                key={mode}
                active={generationMode === mode}
                compact
                description={generationModeDescriptions[mode]}
                onSelect={() => setGenerationMode(mode)}
                title={generationModeLabels[mode]}
              />
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <SectionLabel>Length</SectionLabel>
          <div className="rounded-xl border border-hairline bg-white p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-sm text-ink-950/55">
                {slideCount <= 8
                  ? "짧고 선명한 브리핑"
                  : slideCount >= 14
                    ? "근거까지 담는 확장 구성"
                    : "도입–본론–정리 기본 구성"}
              </p>
              <p className="text-3xl font-bold tabular-nums tracking-tight text-ink-950">
                {slideCount}
                <span className="ml-1 text-sm font-medium text-ink-950/40">장</span>
              </p>
            </div>
            <div className="mt-3">
              <Slider max={20} min={5} onValueChange={setSlideCount} step={1} value={slideCount} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {quickSlideCounts.map((count) => (
                <button
                  key={count}
                  className={cn(
                    "h-8 rounded-lg border px-3 text-[13px] font-medium tabular-nums transition",
                    slideCount === count
                      ? "border-ember bg-ember text-white"
                      : "border-hairline bg-white text-ink-950/60 hover:border-ink-950/25",
                  )}
                  onClick={() => setSlideCount(count)}
                  type="button"
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
