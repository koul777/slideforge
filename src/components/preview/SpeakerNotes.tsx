"use client";

import { useEffect, useState } from "react";

import { Textarea } from "@/components/ui/textarea";
import type { GeneratedSlide } from "@/types";

interface SpeakerNotesProps {
  slide?: GeneratedSlide;
  editable?: boolean;
  onUpdateNotes?: (slideId: string, notes: string) => void;
  onUpdateSourceRefs?: (slideId: string, sourceRefs: string[]) => void;
}

function parseSourceRefs(value: string) {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);
}

/** 입력하는 동안에는 띄어쓰기와 빈 줄을 그대로 두고, 저장할 때만 정리한다. */
function SourceRefsInput({ refs, onChange }: { refs: string[]; onChange: (refs: string[]) => void }) {
  const saved = refs.join("\n");
  const [draft, setDraft] = useState(saved);

  useEffect(() => {
    setDraft((current) => (parseSourceRefs(current).join("\n") === saved ? current : saved));
  }, [saved]);

  return (
    <Textarea
      aria-label="출처"
      className="min-h-[76px] border-sky-100 bg-sky-50/70 text-xs leading-5 text-sky-900"
      onBlur={() => setDraft(saved)}
      onChange={(event) => {
        setDraft(event.target.value);
        onChange(parseSourceRefs(event.target.value));
      }}
      placeholder="파일명, 원문 섹션, URL, 표 이름을 한 줄에 하나씩 적으세요."
      rows={3}
      value={draft}
    />
  );
}

export function SpeakerNotes({
  slide,
  editable = false,
  onUpdateNotes,
  onUpdateSourceRefs,
}: SpeakerNotesProps) {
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
      {editable && onUpdateSourceRefs ? (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">Source refs</p>
          <SourceRefsInput
            key={slide.id}
            onChange={(refs) => onUpdateSourceRefs(slide.id, refs)}
            refs={slide.sourceRefs ?? []}
          />
        </div>
      ) : slide.sourceRefs?.length ? (
        <div className="mt-4 rounded-xl border border-sky-100 bg-sky-50/70 p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">Source refs</p>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-sky-900/75">
            {slide.sourceRefs.map((ref) => (
              <li key={ref}>{ref}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
