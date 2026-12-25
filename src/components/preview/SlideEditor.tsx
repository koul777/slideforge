"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

interface SlideEditorProps {
  value: string;
  /** false를 돌려주면 받아들이지 않은 값으로 보고 되돌린다. */
  onCommit: (nextValue: string) => boolean | void;
  className?: string;
  placeholder?: string;
  label?: string;
  multiline?: boolean;
  allowEmpty?: boolean;
  /** 고치지 않을 때 보여 줄 모양. 없으면 값을 그대로 보여 준다. */
  children?: ReactNode;
}

const LIVE_SAVE_MS = 300;

/** 글자를 누르면 그 자리에서 고친다. 입력하는 동안에도 저장해 새로 고침 때 글이 남는다. */
export function SlideEditor({
  value,
  onCommit,
  className,
  placeholder,
  label,
  multiline = false,
  allowEmpty = false,
  children,
}: SlideEditorProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const original = useRef(value);
  const pending = useRef<{ text: string; save: (text: string) => void } | null>(null);
  const isEditing = draft !== null;

  const flush = () => {
    if (pending.current) {
      pending.current.save(pending.current.text);
      pending.current = null;
    }
  };

  useEffect(() => {
    if (draft === null) {
      return undefined;
    }

    const timer = window.setTimeout(flush, LIVE_SAVE_MS);
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
    };
  }, [draft]);

  useEffect(() => flush, []);

  const change = (text: string) => {
    setDraft(text);
    // 다 지운 상태는 입력을 마칠 때만 저장한다. 바로 저장하면 부제처럼 빈 값이면 사라지는 칸이 입력 도중에 없어진다.
    pending.current = text.trim() ? { text: text.trim(), save: onCommit } : null;
  };

  const finish = (text: string) => {
    pending.current = null;
    setDraft(null);

    const next = text.trim() || (allowEmpty ? "" : original.current);
    if (next !== value && onCommit(next) === false) {
      onCommit(original.current);
    }
  };

  if (!isEditing) {
    return (
      <button
        className={cn(
          "block w-full rounded text-left outline-offset-2 transition hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-current",
          className,
        )}
        onClick={() => {
          original.current = value;
          setDraft(value);
        }}
        title="클릭하여 편집"
        type="button"
      >
        {children ?? (value || placeholder)}
      </button>
    );
  }

  return (
    <span className={cn("grid w-full", className)}>
      {/* 입력 칸이 글 길이만큼 늘어나도록 같은 글을 보이지 않게 겹쳐 둔다. */}
      <span aria-hidden className="invisible whitespace-pre-wrap [grid-area:1/1]">{draft || placeholder} </span>
      <textarea
        aria-label={label ?? placeholder}
        autoFocus
        className="w-full resize-none overflow-hidden rounded bg-transparent p-0 outline outline-2 outline-offset-2 outline-current [font:inherit] [grid-area:1/1] [letter-spacing:inherit] [text-align:inherit]"
        onBlur={() => finish(draft)}
        onChange={(event) => change(multiline ? event.target.value : event.target.value.replace(/\s*\n\s*/g, " "))}
        onKeyDown={(event) => {
          // 한글 조합 중에 누른 Enter는 글자를 확정하는 키라 저장으로 보지 않는다.
          if (event.nativeEvent.isComposing) {
            return;
          }

          if (event.key === "Enter" && (!multiline || event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            finish(draft);
          }

          if (event.key === "Escape") {
            event.preventDefault();
            finish(original.current);
          }
        }}
        placeholder={placeholder}
        rows={1}
        value={draft}
      />
    </span>
  );
}
