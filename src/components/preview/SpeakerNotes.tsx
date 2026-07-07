"use client";

import { Textarea } from "@/components/ui/textarea";
import type { GeneratedSlide } from "@/types";

interface SpeakerNotesProps {
  slide?: GeneratedSlide;
  editable?: boolean;
  onUpdateNotes?: (slideId: string, notes: string) => void;
}

export function SpeakerNotes({ slide, editable = false, onUpdateNotes }: SpeakerNotesProps) {
  if (!slide) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-950/15 bg-white/60 p-6 text-sm leading-7 text-ink-950/50">
        생성된 슬라이드를 선택하면 발표자 노트가 여기에 표시됩니다.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-hairline bg-white p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow text-ink-950/35">Speaker Notes</p>
          <h3 className="mt-2 text-lg font-semibold text-ink-950">{slide.title}</h3>
        </div>
        <span className="rounded-lg bg-paper-soft px-3 py-1 text-xs font-semibold tabular-nums text-ink-950/55">
          {String(slide.slideNumber).padStart(2, "0")}
        </span>
      </div>
      {editable && onUpdateNotes ? (
        <Textarea
          className="mt-4 min-h-[120px] text-sm leading-7"
          onChange={(event) => onUpdateNotes(slide.id, event.target.value)}
          placeholder="발표자 노트를 입력하세요. PPT 내보내기 시 슬라이드 노트로 포함됩니다."
          rows={5}
          value={slide.notes}
        />
      ) : (
        <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">
          {slide.notes || "발표자 노트가 아직 없습니다."}
        </p>
      )}
    </div>
  );
}
