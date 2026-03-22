import type { GeneratedSlide } from "@/types";

interface SpeakerNotesProps {
  slide?: GeneratedSlide;
}

export function SpeakerNotes({ slide }: SpeakerNotesProps) {
  if (!slide) {
    return (
      <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50/70 p-6 text-sm leading-7 text-slate-500">
        생성된 슬라이드를 선택하면 발표자 노트가 여기에 표시됩니다.
      </div>
    );
  }

  return (
    <div className="rounded-[28px] border border-slate-200 bg-white/80 p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
            Speaker Notes
          </p>
          <h3 className="mt-2 text-lg font-semibold text-slate-950">{slide.title}</h3>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
          Slide {slide.slideNumber}
        </span>
      </div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">
        {slide.notes || "발표자 노트가 아직 없습니다."}
      </p>
    </div>
  );
}
