"use client";

import { cn } from "@/lib/utils";
import {
  fontFamilyMap,
  slideTypeLabels,
  type FontOption,
  type GeneratedSlide,
  type ThemeId,
} from "@/types";

import { SlideEditor } from "./SlideEditor";

interface SlidePreviewProps {
  slide: GeneratedSlide;
  theme: ThemeId;
  font: FontOption;
  compact?: boolean;
  editable?: boolean;
  /** AI 이미지 덱: 풀블리드 이미지 + 하단 텍스트 오버레이 미리보기 */
  imageDeckMode?: boolean;
  /** 이미지 생성 진행 중 — 이미지가 없으면 생성 중 오버레이 표시 */
  imagePending?: boolean;
  onUpdateSlide?: (
    slideId: string,
    updates: Partial<Pick<GeneratedSlide, "title" | "subtitle" | "bullets">>,
  ) => void;
  onDeleteSlide?: (slideId: string) => void;
}

function splitBullets(bullets: string[]) {
  const midpoint = Math.ceil(bullets.length / 2);
  return [bullets.slice(0, midpoint), bullets.slice(midpoint)];
}

function getThemeVariant(theme: ThemeId) {
  switch (theme) {
    case "modern-dark":
      return "focus";
    case "clean-white":
      return "editorial";
    case "gradient-blue":
      return "stack";
    case "nature-green":
      return "organic";
    case "corporate-navy":
      return "executive";
    case "creative-coral":
    default:
      return "playful";
  }
}

function getComparisonHeadings(subtitle?: string) {
  const safeSubtitle = subtitle?.trim();

  if (safeSubtitle) {
    const candidates = safeSubtitle
      .split(/\s(?:vs\.?|VS\.?|대|\/|\|)\s/)
      .map((part) => part.trim())
      .filter(Boolean);

    if (candidates.length >= 2) {
      return [candidates[0], candidates[1]] as const;
    }
  }

  return ["항목 A", "항목 B"] as const;
}

function ThemeDecorations({ theme, compact }: { theme: ThemeId; compact: boolean }) {
  const variant = getThemeVariant(theme);

  if (variant === "focus") {
    return (
      <>
        <div className={cn("absolute left-0 top-0 rounded-br-[40px]", compact ? "h-14 w-20" : "h-24 w-36")} style={{ background: "color-mix(in srgb, var(--slide-accent) 24%, transparent)" }} />
        <div className={cn("absolute right-6 rounded-full blur-2xl", compact ? "bottom-5 h-14 w-14" : "bottom-8 h-24 w-24")} style={{ background: "color-mix(in srgb, var(--slide-accent) 24%, transparent)" }} />
      </>
    );
  }

  if (variant === "editorial") {
    return (
      <>
        <div className={cn("absolute left-6 top-0", compact ? "h-full w-[2px]" : "h-full w-[3px]")} style={{ background: "color-mix(in srgb, var(--slide-accent) 60%, transparent)" }} />
        <div className={cn("absolute right-5 top-5 rounded-[20px] border", compact ? "h-10 w-16" : "h-16 w-28")} style={{ borderColor: "var(--slide-border)", background: "var(--slide-panel)" }} />
      </>
    );
  }

  if (variant === "stack") {
    return (
      <>
        <div className={cn("absolute right-4 top-5 rounded-[22px] border backdrop-blur-sm", compact ? "h-12 w-20" : "h-20 w-32")} style={{ borderColor: "var(--slide-border)", background: "rgba(255,255,255,0.12)" }} />
        <div className={cn("absolute bottom-5 left-5 rounded-[22px] border backdrop-blur-sm", compact ? "h-10 w-24" : "h-16 w-40")} style={{ borderColor: "var(--slide-border)", background: "rgba(255,255,255,0.1)" }} />
      </>
    );
  }

  if (variant === "organic") {
    return (
      <>
        <div className={cn("absolute right-5 top-5 rounded-full", compact ? "h-12 w-12" : "h-20 w-20")} style={{ background: "color-mix(in srgb, var(--slide-accent) 22%, transparent)" }} />
        <div className={cn("absolute left-5 rounded-full blur-3xl", compact ? "bottom-4 h-12 w-20" : "bottom-6 h-20 w-32")} style={{ background: "color-mix(in srgb, var(--slide-accent) 18%, transparent)" }} />
      </>
    );
  }

  if (variant === "executive") {
    return (
      <>
        <div className={cn("absolute left-0 top-0 w-full", compact ? "h-10" : "h-16")} style={{ background: "color-mix(in srgb, var(--slide-accent) 16%, transparent)" }} />
        <div className="absolute bottom-5 right-5 flex gap-2">
          {[0, 1, 2].map((item) => (
            <div key={item} className={cn("rounded-[12px] border", compact ? "h-7 w-7" : "h-10 w-10")} style={{ borderColor: "var(--slide-border)", background: "var(--slide-panel)" }} />
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <div className={cn("absolute right-5 top-5 rotate-6 rounded-[20px]", compact ? "h-10 w-16" : "h-16 w-24")} style={{ background: "color-mix(in srgb, var(--slide-accent) 28%, transparent)" }} />
      <div className={cn("absolute bottom-5 left-5 -rotate-3 rounded-[18px]", compact ? "h-8 w-24" : "h-12 w-36")} style={{ background: "color-mix(in srgb, var(--slide-panel) 80%, transparent)" }} />
    </>
  );
}

export function SlidePreview({
  slide,
  theme,
  font,
  compact = false,
  editable = false,
  imageDeckMode = false,
  imagePending = false,
  onUpdateSlide,
  onDeleteSlide,
}: SlidePreviewProps) {
  const bullets = compact ? slide.bullets.slice(0, 4) : slide.bullets;
  const [leftBullets, rightBullets] = splitBullets(bullets);
  const [leftHeading, rightHeading] = getComparisonHeadings(slide.subtitle);
  const variant = getThemeVariant(theme);

  // 이미지가 있거나 생성 중일 때만 이미지 덱 레이아웃(텍스트는 이미지 안에 있으므로 오버레이하지 않음).
  // 구성안 검토 단계에서는 편집 가능한 테마 레이아웃을 보여준다.
  const showImageDeckLayout = imageDeckMode && (Boolean(slide.imageData) || imagePending);

  const updateBullet = (bulletIndex: number, nextValue: string) => {
    if (!editable || !onUpdateSlide) {
      return;
    }

    onUpdateSlide(slide.id, {
      bullets: slide.bullets.map((bullet, index) => (index === bulletIndex ? nextValue : bullet)),
    });
  };

  const titleNode = editable && onUpdateSlide && !compact ? (
    <SlideEditor
      className="px-2 py-1"
      inputClassName={compact ? "text-sm font-semibold" : "text-4xl font-semibold sm:text-5xl"}
      onCommit={(nextValue) => onUpdateSlide(slide.id, { title: nextValue })}
      placeholder="슬라이드 제목"
      value={slide.title}
    />
  ) : (
    <div>{slide.title}</div>
  );

  const subtitleNode = slide.subtitle ? (
    editable && onUpdateSlide && !compact ? (
      <SlideEditor
        allowEmpty
        className="mt-2 px-2 py-1"
        inputClassName="text-base"
        onCommit={(nextValue) => onUpdateSlide(slide.id, { subtitle: nextValue })}
        placeholder="부제목"
        value={slide.subtitle}
      />
    ) : (
      <div>{slide.subtitle}</div>
    )
  ) : null;

  return (
    <div
      className={cn(
        "relative aspect-[16/9] w-full overflow-hidden border",
        compact ? "rounded-[24px] p-4" : "rounded-[34px] p-6 sm:p-8",
      )}
      data-slide-theme={theme}
      style={{
        fontFamily: fontFamilyMap[font],
        borderColor: "var(--slide-border)",
        boxShadow: compact ? undefined : "0 28px 90px -40px rgba(15, 23, 42, 0.38)",
      }}
    >
      <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(255,255,255,0.06), transparent 22%)" }} />
      {slide.imageData ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            src={slide.imageData}
          />
          {!showImageDeckLayout ? (
            <div className="pointer-events-none absolute inset-0 bg-slate-950/50" />
          ) : null}
        </>
      ) : null}
      {!showImageDeckLayout ? <ThemeDecorations compact={compact} theme={theme} /> : null}

      {showImageDeckLayout ? (
        <>
          <div className={cn("absolute z-10 flex items-center gap-2", compact ? "left-3 top-3" : "left-5 top-5")}>
            <span
              className={cn(
                "rounded-full bg-black/40 font-semibold text-white/90 backdrop-blur-sm",
                compact ? "px-2 py-0.5 text-[9px]" : "px-3 py-1 text-[11px]",
              )}
            >
              {String(slide.slideNumber).padStart(2, "0")}
            </span>
          </div>
          {onDeleteSlide ? (
            <button
              className="absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60"
              onClick={() => onDeleteSlide(slide.id)}
              title="슬라이드 삭제"
              type="button"
            >
              ×
            </button>
          ) : null}
          {!slide.imageData ? (
            <div
              className={cn(
                "absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/85 text-center text-white/85",
                compact ? "p-3" : "p-8",
              )}
            >
              <span
                className={cn(
                  "animate-spin rounded-full border-2 border-white/20 border-t-[#FF8A2E]",
                  compact ? "h-5 w-5" : "h-8 w-8",
                )}
              />
              <p className={cn("font-medium", compact ? "mt-2 text-xs" : "mt-4 text-base")}>
                {compact ? "생성 중..." : "ChatGPT가 이 페이지를 그리는 중..."}
              </p>
              {!compact ? <p className="mt-1.5 max-w-md text-sm text-white/55">{slide.title}</p> : null}
            </div>
          ) : null}
        </>
      ) : (
      <div className="relative flex h-full flex-col">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "rounded-full font-semibold uppercase tracking-[0.18em]",
                compact ? "px-2 py-1 text-[9px]" : "px-3 py-1.5 text-[11px]",
              )}
              style={{ background: "var(--slide-panel)", color: "var(--slide-muted)" }}
            >
              {String(slide.slideNumber).padStart(2, "0")}
            </span>
            <span
              className={cn("rounded-full font-medium", compact ? "px-2 py-1 text-[9px]" : "px-3 py-1.5 text-xs")}
              style={{ background: "color-mix(in srgb, var(--slide-accent) 18%, transparent)", color: "var(--slide-text)" }}
            >
              {slideTypeLabels[slide.type]}
            </span>
          </div>

          {onDeleteSlide && !compact ? (
            <button
              className="flex h-10 w-10 items-center justify-center rounded-full border transition hover:-translate-y-0.5"
              onClick={() => onDeleteSlide(slide.id)}
              style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)", color: "var(--slide-text)" }}
              title="슬라이드 삭제"
              type="button"
            >
              <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 24 24" width="16">
                <path d="M4 7h16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                <path d="M9.5 11v6" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                <path d="M14.5 11v6" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                <path d="M7 7l.7 11.2a2 2 0 0 0 2 1.8h4.6a2 2 0 0 0 2-1.8L17 7" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                <path d="M9 7V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8V7" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
              </svg>
            </button>
          ) : null}
        </div>

        {slide.type === "title" ? (
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center text-center">
            <div className={cn("mx-auto rounded-full", compact ? "mb-4 h-1.5 w-12" : "mb-6 h-2 w-16")} style={{ background: "var(--slide-accent)" }} />
            <div
              className={cn(
                "font-semibold leading-tight",
                compact ? "max-w-[90%] text-lg" : "max-w-[84%] text-4xl sm:text-5xl",
                slide.imageData && "text-white drop-shadow",
              )}
            >
              {titleNode}
            </div>
            {subtitleNode ? (
              <div
                className={cn(
                  "mt-4 max-w-[78%] leading-7",
                  compact ? "text-xs" : "text-base sm:text-lg",
                  slide.imageData ? "text-white/90" : undefined,
                )}
                style={slide.imageData ? undefined : { color: "var(--slide-muted)" }}
              >
                {subtitleNode}
              </div>
            ) : null}
          </div>
        ) : null}

        {slide.type === "section" ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className={cn("mb-5 rounded-full", compact ? "h-12 w-12" : "h-16 w-16")} style={{ background: "color-mix(in srgb, var(--slide-accent) 22%, transparent)" }} />
            <div className={cn("font-semibold leading-tight", compact ? "max-w-[90%] text-xl" : "max-w-[78%] text-4xl sm:text-[2.6rem]")}>{titleNode}</div>
            {subtitleNode ? (
              <div className={cn("mt-3", compact ? "text-[11px]" : "text-base")} style={{ color: "var(--slide-muted)" }}>
                {subtitleNode}
              </div>
            ) : null}
          </div>
        ) : null}

        {slide.type === "content" ? (
          <div className={cn("flex flex-1 flex-col", compact ? "pt-5" : "pt-6") }>
            <div className={cn("font-semibold leading-tight", compact ? "max-w-[92%] text-base" : "max-w-[82%] text-3xl sm:text-[2rem]")}>{titleNode}</div>
            {subtitleNode ? (
              <div className={cn("mt-3 max-w-[86%]", compact ? "text-[11px]" : "text-base")} style={{ color: "var(--slide-muted)" }}>
                {subtitleNode}
              </div>
            ) : null}
            <ul className={cn("mt-6 grid gap-3", compact ? "text-[11px]" : "text-base", variant === "editorial" && !compact ? "max-w-[84%]" : "max-w-[90%]") }>
              {bullets.map((bullet, index) => (
                <li key={`${slide.id}-bullet-${index}`} className="flex items-start gap-3">
                  <span className={cn("mt-1 rounded-full", compact ? "h-2 w-2" : "h-2.5 w-2.5")} style={{ background: "var(--slide-accent)" }} />
                  <div className="flex-1 leading-7">
                    {editable && onUpdateSlide && !compact ? (
                      <SlideEditor
                        className="px-2 py-1"
                        inputClassName="text-base"
                        onCommit={(nextValue) => updateBullet(index, nextValue)}
                        placeholder="핵심 포인트"
                        value={bullet}
                      />
                    ) : (
                      <span>{bullet}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {slide.type === "comparison" ? (
          <div className="flex flex-1 flex-col pt-6">
            <div className={cn("font-semibold leading-tight", compact ? "max-w-[92%] text-base" : "max-w-[82%] text-3xl sm:text-[2rem]")}>{titleNode}</div>
            {subtitleNode ? (
              <div className={cn("mt-3", compact ? "text-[11px]" : "text-base")} style={{ color: "var(--slide-muted)" }}>
                {subtitleNode}
              </div>
            ) : null}
            <div className="mt-6 grid flex-1 grid-cols-2 gap-3">
              {[
                { heading: leftHeading, items: leftBullets, offset: 0 },
                { heading: rightHeading, items: rightBullets, offset: leftBullets.length },
              ].map((column, columnIndex) => (
                <div
                  key={`${slide.id}-column-${columnIndex}`}
                  className={cn("rounded-[24px] p-4", compact ? "text-[11px]" : "text-sm")}
                  style={{ background: "var(--slide-panel)", border: "1px solid var(--slide-border)" }}
                >
                  <p className="mb-3 font-semibold" style={{ color: "var(--slide-muted)" }}>{column.heading}</p>
                  <div className="space-y-2 leading-6">
                    {column.items.map((bullet, index) => {
                      const globalIndex = column.offset + index;

                      return (
                        <div key={`${slide.id}-comparison-${globalIndex}`} className="flex items-start gap-2">
                          <span style={{ color: "var(--slide-accent)" }}>•</span>
                          <div className="flex-1">
                            {editable && onUpdateSlide && !compact ? (
                              <SlideEditor
                                className="px-2 py-1"
                                inputClassName="text-sm"
                                onCommit={(nextValue) => updateBullet(globalIndex, nextValue)}
                                placeholder="비교 포인트"
                                value={bullet}
                              />
                            ) : (
                              <span>{bullet}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {slide.type === "image_content" ? (
          <div className={cn("relative z-10 flex flex-1 gap-4", compact ? "flex-col pt-3" : "flex-row pt-5")}>
            <div className={cn("flex flex-col", compact ? "w-full" : "w-[46%]")}>
              <div className={cn("font-semibold leading-tight", compact ? "text-base" : "text-2xl")}>{titleNode}</div>
              <ul className={cn("mt-4 grid gap-2", compact ? "text-[11px]" : "text-sm")}>
                {bullets.map((bullet, index) => (
                  <li key={`${slide.id}-ic-${index}`} className="flex gap-2">
                    <span style={{ color: "var(--slide-accent)" }}>•</span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
            {slide.imageData ? (
              <div
                className={cn("overflow-hidden rounded-[20px] border", compact ? "aspect-video w-full" : "w-[52%]")}
                style={{ borderColor: "var(--slide-border)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="" className="h-full w-full object-cover" src={slide.imageData} />
              </div>
            ) : (
              <div
                className={cn("flex items-center justify-center rounded-[20px] border border-dashed", compact ? "aspect-video w-full" : "w-[52%]")}
                style={{ borderColor: "var(--slide-border)", background: "var(--slide-panel)", color: "var(--slide-muted)" }}
              >
                <span className="text-xs">이미지 생성 대기</span>
              </div>
            )}
          </div>
        ) : null}

        {slide.type === "chart" && slide.chart ? (
          <div className="relative z-10 flex flex-1 flex-col pt-5">
            <div className={cn("font-semibold leading-tight", compact ? "text-base" : "text-2xl")}>{titleNode}</div>
            <div className="mt-6 flex flex-1 items-end gap-2 px-4 pb-4">
              {slide.chart.labels.map((label, index) => {
                const max = Math.max(...slide.chart!.values, 1);
                const height = `${Math.max(12, (slide.chart!.values[index] / max) * 100)}%`;
                return (
                  <div key={`${slide.id}-bar-${index}`} className="flex flex-1 flex-col items-center gap-2">
                    <div className="flex h-32 w-full items-end justify-center">
                      <div className="w-full max-w-[48px] rounded-t-md" style={{ height, background: "var(--slide-accent)" }} />
                    </div>
                    <span className="text-center text-[10px]" style={{ color: "var(--slide-muted)" }}>{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {slide.type === "kpi" && slide.kpiCards ? (
          <div className="relative z-10 flex flex-1 flex-col pt-5">
            <div className={cn("font-semibold leading-tight", compact ? "text-base" : "text-2xl")}>{titleNode}</div>
            <div className="mt-5 grid flex-1 grid-cols-2 gap-3 lg:grid-cols-3">
              {slide.kpiCards.map((card, index) => (
                <div
                  key={`${slide.id}-kpi-${index}`}
                  className="rounded-[20px] border p-4"
                  style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)" }}
                >
                  <p className="text-2xl font-bold" style={{ color: "var(--slide-accent)" }}>{card.value}</p>
                  <p className="mt-1 text-sm font-semibold">{card.label}</p>
                  {card.description ? (
                    <p className="mt-1 text-xs" style={{ color: "var(--slide-muted)" }}>{card.description}</p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {slide.type === "summary" ? (
          <div className="flex flex-1 flex-col pt-6">
            <div className={cn("font-semibold leading-tight", compact ? "max-w-[92%] text-base" : "max-w-[82%] text-3xl sm:text-[2rem]")}>{titleNode}</div>
            {subtitleNode ? (
              <div className={cn("mt-3", compact ? "text-[11px]" : "text-base")} style={{ color: "var(--slide-muted)" }}>
                {subtitleNode}
              </div>
            ) : null}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {bullets.map((bullet, index) => (
                <div
                  key={`${slide.id}-summary-${index}`}
                  className={cn("rounded-[22px] p-4", compact ? "text-[11px]" : "text-sm")}
                  style={{ background: "var(--slide-panel)", border: "1px solid var(--slide-border)" }}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold"
                      style={{
                        background: "var(--slide-accent)",
                        color:
                          theme === "clean-white" || theme === "creative-coral" || theme === "nature-green"
                            ? "#0f172a"
                            : "#111827",
                      }}
                    >
                      {index + 1}
                    </div>
                    <div className="flex-1 leading-6">
                      {editable && onUpdateSlide && !compact ? (
                        <SlideEditor
                          className="px-2 py-1"
                          inputClassName="text-sm"
                          onCommit={(nextValue) => updateBullet(index, nextValue)}
                          placeholder="요약 포인트"
                          value={bullet}
                        />
                      ) : (
                        <span>{bullet}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      )}
    </div>
  );
}
