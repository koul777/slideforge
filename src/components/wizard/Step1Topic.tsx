"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useSlideStore } from "@/store/useSlideStore";
import {
  inputModeDescriptions,
  inputModeLabels,
  toneOptions,
  type InputMode,
  type Tone,
} from "@/types";

const quickSlideCounts = [6, 8, 10, 12, 15, 18];

const toneVisualMap: Record<
  Tone,
  {
    code: string;
    summary: string;
    keywords: [string, string];
    chipClassName: string;
  }
> = {
  business: {
    code: "BZ",
    summary: "보고, 제안, 임원 브리핑에 적합한 톤",
    keywords: ["명확한 전달", "안정적인 톤"],
    chipClassName: "bg-slate-950 text-white",
  },
  casual: {
    code: "CA",
    summary: "공유 세션과 교육형 발표에 적합한 톤",
    keywords: ["부드러운 흐름", "친근한 표현"],
    chipClassName: "bg-sky-100 text-sky-700",
  },
  academic: {
    code: "AC",
    summary: "연구, 정책, 분석형 발표에 적합한 톤",
    keywords: ["논리 구조", "근거 중심"],
    chipClassName: "bg-emerald-100 text-emerald-700",
  },
  minimal: {
    code: "MN",
    summary: "짧고 명료한 전달에 적합한 톤",
    keywords: ["짧은 문장", "미니멀 전개"],
    chipClassName: "bg-amber-100 text-amber-700",
  },
};

const modeCardMeta: Record<
  InputMode,
  {
    code: string;
    accentClassName: string;
    summary: string;
  }
> = {
  "ai-generate": {
    code: "AI",
    accentClassName: "bg-slate-950 text-white",
    summary: "주제 중심으로 AI가 스스로 발표 흐름과 콘텐츠를 생성합니다.",
  },
  "direct-text": {
    code: "TXT",
    accentClassName: "bg-blue-100 text-blue-700",
    summary: "붙여 넣은 텍스트를 바탕으로 핵심 구조를 정리합니다.",
  },
};

export function Step1Topic() {
  const {
    inputMode,
    purpose,
    setInputMode,
    setPurpose,
    setSlideCount,
    setTitle,
    setTone,
    slideCount,
    title,
    tone,
  } = useSlideStore((state) => ({
    inputMode: state.inputMode,
    title: state.title,
    purpose: state.purpose,
    tone: state.tone,
    slideCount: state.slideCount,
    setInputMode: state.setInputMode,
    setTitle: state.setTitle,
    setPurpose: state.setPurpose,
    setTone: state.setTone,
    setSlideCount: state.setSlideCount,
  }));

  const selectedTone = toneOptions.find((option) => option.value === tone) ?? toneOptions[0];
  const selectedToneVisual = toneVisualMap[tone];
  const selectedModeMeta = modeCardMeta[inputMode];

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
      <Card className="border-slate-200/80 bg-white/95">
        <CardHeader className="pb-3">
          <CardTitle>입력 방식을 먼저 선택해 주세요</CardTitle>
          <CardDescription>
            AI가 주제만으로 콘텐츠를 만들지, 직접 넣은 텍스트를 근거로 구조화할지 여기서 결정합니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2.5 lg:grid-cols-2">
            {(["ai-generate", "direct-text"] as InputMode[]).map((mode) => {
              const active = inputMode === mode;
              const meta = modeCardMeta[mode];

              return (
                <button
                  key={mode}
                  className={cn(
                    "rounded-[22px] border p-3.5 text-left transition-all",
                    active
                      ? "border-slate-950 bg-slate-950 text-white shadow-soft"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
                  )}
                  onClick={() => setInputMode(mode)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-2xl text-[11px] font-semibold",
                        active ? "bg-white/12 text-white" : meta.accentClassName,
                      )}
                    >
                      {meta.code}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
                        active ? "bg-white/10 text-slate-200" : "bg-slate-100 text-slate-400",
                      )}
                    >
                      {active ? "Selected" : "Mode"}
                    </span>
                  </div>
                  <p className="mt-3 text-[15px] font-semibold">{inputModeLabels[mode]}</p>
                  <p className={cn("mt-2 text-sm leading-6", active ? "text-slate-200" : "text-slate-500")}>
                    {inputModeDescriptions[mode]}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_260px]">
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="presentation-title">프레젠테이션 주제</Label>
                <Input
                  id="presentation-title"
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="예: 공공기관 HR 업무에 생성형 AI를 도입하는 실행 전략"
                  value={title}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="presentation-purpose">
                  {inputMode === "ai-generate" ? "대상 / 방향 / 기대 결과 (선택)" : "목적 / 청중 / 기대 결과 (선택)"}
                </Label>
                <Textarea
                  className={cn(
                    "text-[15px] leading-6",
                    inputMode === "ai-generate" ? "min-h-[112px]" : "min-h-[140px]",
                  )}
                  id="presentation-purpose"
                  onChange={(event) => setPurpose(event.target.value)}
                  placeholder={
                    inputMode === "ai-generate"
                      ? "누가 볼 발표인지, 어떤 방향으로 전개하고 싶은지 적어 두면 AI가 더 안정적으로 초안을 만듭니다. 비워 두어도 생성할 수 있습니다."
                      : "직접 텍스트를 넣더라도 발표 목적과 청중을 적어 두면 요약 방향이 더 또렷해집니다."
                  }
                  rows={inputMode === "ai-generate" ? 4 : 5}
                  value={purpose}
                />
              </div>
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-[linear-gradient(180deg,rgba(248,250,252,0.98),rgba(241,245,249,0.92))] p-3.5">
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-2xl text-xs font-semibold",
                    selectedModeMeta.accentClassName,
                  )}
                >
                  {selectedModeMeta.code}
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Current Mode</p>
                  <p className="mt-1 text-base font-semibold text-slate-950">{inputModeLabels[inputMode]}</p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-600">{selectedModeMeta.summary}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(inputMode === "ai-generate"
                  ? ["주제 중심 생성", "콘텐츠 자동 기획"]
                  : ["원문 기반 요약", "텍스트 근거 유지"]
                ).map((item) => (
                  <span key={item} className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
                    {item}
                  </span>
                ))}
              </div>

              <div className="mt-4 rounded-[20px] border border-slate-200 bg-white p-3.5">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Tone</p>
                <div className="mt-2.5 flex items-start gap-3">
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-2xl text-xs font-semibold",
                      selectedToneVisual.chipClassName,
                    )}
                  >
                    {selectedToneVisual.code}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-950">{selectedTone.label}</p>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">{selectedToneVisual.summary}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4">
        <Card className="border-slate-200/80 bg-white/95">
          <CardHeader className="pb-3">
            <CardTitle>톤 선택</CardTitle>
            <CardDescription>발표 문체와 무드를 정하면 이후 구조화와 디자인이 더 일관되게 맞춰집니다.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2">
              {toneOptions.map((option) => {
                const checked = option.value === tone;
                const visual = toneVisualMap[option.value];

                return (
                  <button
                    key={option.value}
                    className={cn(
                      "rounded-[22px] border p-3 text-left transition-all",
                      checked
                        ? "border-slate-950 bg-slate-950 text-white shadow-soft"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
                    )}
                    onClick={() => setTone(option.value)}
                    type="button"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-2xl text-[11px] font-semibold",
                          checked ? "bg-white/12 text-white" : visual.chipClassName,
                        )}
                      >
                        {visual.code}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.18em]",
                          checked ? "bg-white/10 text-slate-200" : "bg-slate-100 text-slate-400",
                        )}
                      >
                        {checked ? "Selected" : "Tone"}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-semibold">{option.label}</p>
                    <p className={cn("mt-1 text-xs leading-5", checked ? "text-slate-200" : "text-slate-500")}>
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 bg-white/95">
          <CardHeader className="pb-3">
            <CardTitle>슬라이드 수</CardTitle>
            <CardDescription>장수는 직접 정하고, 그 안에서 정보 밀도와 우선순위를 조절해 구조화합니다.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-end justify-between gap-3 rounded-[22px] border border-slate-200 bg-slate-50/90 px-4 py-4">
              <div>
                <p className="text-sm font-medium text-slate-500">현재 설정</p>
                <p className="mt-1 text-xs text-slate-500">
                  {slideCount <= 8
                    ? "짧고 선명한 브리핑 구조"
                    : slideCount >= 14
                      ? "세부 이력과 근거까지 담는 확장 구조"
                      : "입문-본론-정리 균형이 좋은 기본 구조"}
                </p>
              </div>
              <div className="flex items-end gap-1">
                <span className="text-4xl font-semibold tracking-tight text-slate-950">{slideCount}</span>
                <span className="pb-1 text-sm font-medium text-slate-400">장</span>
              </div>
            </div>

            <div className="rounded-[22px] border border-slate-200 bg-[linear-gradient(180deg,rgba(248,250,252,0.95),rgba(241,245,249,0.9))] p-4">
              <Slider max={20} min={5} onValueChange={setSlideCount} step={1} value={slideCount} />
              <div className="mt-2 flex justify-between text-[11px] text-slate-400">
                <span>5장</span>
                <span>10장</span>
                <span>15장</span>
                <span>20장</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {quickSlideCounts.map((count) => (
                  <button
                    key={count}
                    className={cn(
                      "inline-flex h-9 items-center justify-center rounded-full border px-3.5 text-sm font-medium transition",
                      slideCount === count
                        ? "border-slate-950 bg-slate-950 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900",
                    )}
                    onClick={() => setSlideCount(count)}
                    type="button"
                  >
                    {count}장
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

