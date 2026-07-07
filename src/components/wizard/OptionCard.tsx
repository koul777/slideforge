"use client";

import { cn } from "@/lib/utils";

/** 선택형 옵션 카드 — 위저드 공통 셀렉션 스타일 */
export function OptionCard({
  active,
  title,
  description,
  onSelect,
  compact = false,
}: {
  active: boolean;
  title: string;
  description?: string;
  onSelect: () => void;
  compact?: boolean;
}) {
  return (
    <button
      className={cn(
        "relative rounded-xl border text-left transition-all",
        compact ? "px-3.5 py-2.5" : "p-4",
        active
          ? "border-ember bg-ember-tint shadow-[0_0_0_1px_#F4581C]"
          : "border-hairline bg-white hover:border-ink-950/25",
      )}
      onClick={onSelect}
      type="button"
    >
      <span className="flex items-center justify-between gap-2">
        <span className={cn("font-semibold text-ink-950", compact ? "text-[13px]" : "text-sm")}>
          {title}
        </span>
        <span
          className={cn(
            "flex h-4 w-4 flex-none items-center justify-center rounded-full border transition",
            active ? "border-ember bg-ember" : "border-ink-950/20 bg-white",
          )}
        >
          {active ? (
            <svg fill="none" height="9" viewBox="0 0 24 24" width="9">
              <path d="M5 12.5 10 17.5 19 7" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.4" />
            </svg>
          ) : null}
        </span>
      </span>
      {description ? (
        <span className={cn("mt-1 block leading-5 text-ink-950/50", compact ? "text-xs" : "text-[13px]")}>
          {description}
        </span>
      ) : null}
    </button>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow text-ink-950/35">{children}</p>;
}
