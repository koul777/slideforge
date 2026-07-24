"use client";

import Image from "next/image";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { AIProviderLogin } from "@/components/wizard/AIProviderLogin";
import { MAX_SOURCE_CHARS } from "@/lib/ai-request-validation";
import { cn } from "@/lib/utils";
import { OptionCard, SectionLabel } from "@/components/wizard/OptionCard";
import { useSlideStore } from "@/store/useSlideStore";
import {
  deckFormatDescriptions,
  deckFormatLabels,
  deckRenderModeDescriptions,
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
  const isContentOverLimit = content.length > MAX_SOURCE_CHARS;

  return (
    <div className="mx-auto grid max-w-5xl gap-8 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:gap-10">
      <div className="xl:col-span-2">
        <div className="relative min-h-[260px] overflow-hidden rounded-xl border border-hairline bg-ink-950 shadow-[0_18px_48px_-32px_rgba(15,23,42,0.45)] sm:min-h-[330px]">
          <Image
            alt="SlideForge AI 프레젠테이션 제작 화면을 상징하는 대표 이미지"
            className="absolute inset-0 h-full w-full object-cover"
            fill
            priority
            sizes="(min-width: 1280px) 1024px, 100vw"
            src="/slideforge-cover.png"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(15,23,42,0.88)_0%,rgba(15,23,42,0.58)_37%,rgba(15,23,42,0.08)_72%)]" />
          <div className="relative flex min-h-[260px] max-w-xl flex-col justify-end px-5 py-6 text-white sm:min-h-[330px] sm:px-8 sm:py-8">
            <p className="eyebrow text-ember-soft">SlideForge</p>
            <h2 className="mt-3 max-w-lg text-2xl font-bold leading-tight tracking-normal [word-break:keep-all] sm:text-5xl">
              AI 프레젠테이션 스튜디오
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-white/72 [word-break:keep-all] sm:text-base">
              주제와 원문에서 슬라이드 초안을 만들고, 편집·저장·불러오기·PPT/PDF 내보내기까지 한 화면에서 이어갑니다.
            </p>
          </div>
        </div>
      </div>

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
              {isContentOverLimit ? (
                <p className="mt-2 text-[13px] leading-5 text-red-600">
                  원문은 최대 {MAX_SOURCE_CHARS.toLocaleString("ko-KR")}자까지 생성에 사용할 수 있습니다. 핵심 자료만 남겨 주세요.
                </p>
              ) : null}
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
          <div className="grid gap-2">
            <OptionCard
              active={deckRenderMode === "editable"}
              compact
              description={`${deckRenderModeDescriptions.editable} API 비용 없이 빠르게 초안을 다듬습니다.`}
              onSelect={() => setDeckRenderMode("editable")}
              title={`${deckRenderModeLabels.editable} (권장)`}
            />
            <OptionCard
              active={deckRenderMode === "image-deck"}
              compact
              description={`${deckRenderModeDescriptions["image-deck"]} 이미지 API가 연결된 환경에서 사용하세요. 현재 공개 빌드는 프롬프트·텍스트 오버레이 검토 중심입니다.`}
              onSelect={() => setDeckRenderMode("image-deck")}
              title={`${deckRenderModeLabels["image-deck"]} (이미지 API 필요)`}
            />
          </div>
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
              <p className="text-3xl font-bold tabular-nums tracking-normal text-ink-950">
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
