"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

interface SlideEditorProps {
  value: string;
  onCommit: (nextValue: string) => void;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
  multiline?: boolean;
  allowEmpty?: boolean;
  disabled?: boolean;
}

export function SlideEditor({
  value,
  onCommit,
  className,
  inputClassName,
  placeholder,
  multiline = false,
  allowEmpty = false,
  disabled = false,
}: SlideEditorProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    const trimmed = draft.trim();
    const nextValue = trimmed || (allowEmpty ? "" : value);
    onCommit(nextValue);
    setDraft(nextValue);
    setIsEditing(false);
  };

  const cancel = () => {
    setDraft(value);
    setIsEditing(false);
  };

  if (disabled) {
    return <div className={className}>{value || placeholder}</div>;
  }

  if (isEditing) {
    if (multiline) {
      return (
        <textarea
          autoFocus
          className={cn(
            "w-full resize-none rounded-2xl border border-transparent bg-transparent px-2 py-1 outline-none ring-0",
            inputClassName,
          )}
          onBlur={commit}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              commit();
            }

            if (event.key === "Escape") {
              event.preventDefault();
              cancel();
            }
          }}
          rows={3}
          style={{
            color: "var(--slide-text)",
            background: "var(--slide-panel)",
            borderColor: "var(--slide-border)",
          }}
          value={draft}
        />
      );
    }

    return (
      <input
        autoFocus
        className={cn(
          "w-full rounded-2xl border border-transparent bg-transparent px-2 py-1 outline-none ring-0",
          inputClassName,
        )}
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }

          if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
        style={{
          color: "var(--slide-text)",
          background: "var(--slide-panel)",
          borderColor: "var(--slide-border)",
        }}
        value={draft}
      />
    );
  }

  return (
    <button
      className={cn(
        "w-full rounded-2xl text-left transition hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20",
        className,
      )}
      onClick={() => setIsEditing(true)}
      style={{ color: value ? "var(--slide-text)" : "var(--slide-muted)" }}
      title="클릭하여 편집"
      type="button"
    >
      {value || placeholder}
    </button>
  );
}
