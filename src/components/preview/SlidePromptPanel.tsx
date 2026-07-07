"use client";

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { slideTypeLabels, type GeneratedSlide } from "@/types";

interface SlidePromptPanelProps {
  slide: GeneratedSlide;
  onUpdatePrompt: (prompt: string) => void;
}

/** AI 이미지 덱 — 구성안 검토 단계에서 장별 ChatGPT 이미지 프롬프트를 편집 */
export function SlidePromptPanel({ slide, onUpdatePrompt }: SlidePromptPanelProps) {
  const prompt = slide.imagePrompt ?? "";

  return (
    <div className="overflow-hidden rounded-xl border border-hairline bg-white">
      <div className="border-b border-hairline bg-paper-soft/60 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow text-ink-950/35">#{String(slide.slideNumber).padStart(2, "0")}</span>
          <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-ink-950/55">
            {slideTypeLabels[slide.type]}
          </span>
        </div>
        <p className="mt-2 text-base font-semibold text-ink-950">{slide.title || "제목 없음"}</p>
        {slide.subtitle ? (
          <p className="mt-1 text-sm leading-6 text-ink-950/55">{slide.subtitle}</p>
        ) : null}
      </div>

      <div className="space-y-3 p-5">
        <div className="space-y-2">
          <Label htmlFor={`slide-prompt-${slide.id}`}>이미지 생성 프롬프트</Label>
          <p className="text-[13px] leading-5 text-ink-950/50">
            ChatGPT가 이 슬라이드를 그릴 때 사용하는 지시입니다. 레이아웃·색감·한국어 카피를 여기서
            직접 고치면 됩니다. 텍스트는 이미지 안에 렌더됩니다.
          </p>
          <Textarea
            className="min-h-[280px] font-mono text-xs leading-6"
            id={`slide-prompt-${slide.id}`}
            onChange={(event) => onUpdatePrompt(event.target.value)}
            placeholder="슬라이드 비주얼·레이아웃·렌더할 한국어 텍스트를 영문 또는 한국어로 작성..."
            rows={14}
            value={prompt}
          />
        </div>

        {slide.bullets.filter(Boolean).length > 0 ? (
          <div className="rounded-lg border border-hairline bg-paper-soft/50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-950/40">
              구조 요약 (참고)
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-950/60">
              {slide.bullets.filter(Boolean).map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
