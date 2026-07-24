"use client";

/* eslint-disable @next/next/no-img-element -- User-provided data URLs must render without an optimization endpoint. */

import type { CSSProperties } from "react";

import {
  formatChartValue,
  getChartPercent,
  getContentLayout,
  getVisibleBullets,
  splitBalanced,
  splitBulletText,
} from "@/lib/slide-design-quality";
import { THEME_COLOR_TOKENS, tokenToWebCssVars } from "@/lib/theme-tokens";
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
  imageDeckMode?: boolean;
  imagePending?: boolean;
  onUpdateSlide?: (
    slideId: string,
    updates: Partial<Pick<GeneratedSlide, "title" | "subtitle" | "bullets" | "textOverlayMode">>,
  ) => void;
  onDeleteSlide?: (slideId: string) => void;
}

function comparisonHeadings(subtitle?: string) {
  const parts = subtitle?.split(/\s(?:vs\.?|VS\.?|대|\/|\|)\s/).map((value) => value.trim()).filter(Boolean);
  return parts && parts.length > 1 ? ([parts[0], parts[1]] as const) : (["현재", "목표"] as const);
}

function Decorations({ compact }: { compact: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className={cn("absolute inset-y-0 right-0", compact ? "w-16" : "w-36")} style={{ background: "linear-gradient(90deg, transparent, color-mix(in srgb, var(--slide-accent-alt) 12%, transparent))" }} />
      <div className={cn("absolute left-0 top-0", compact ? "h-10 w-full" : "h-16 w-full")} style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--slide-accent) 9%, transparent), transparent)" }} />
      <div className="absolute inset-0 opacity-[0.11]" style={{ backgroundImage: "linear-gradient(var(--slide-muted) .7px, transparent .7px), linear-gradient(90deg, var(--slide-muted) .7px, transparent .7px)", backgroundSize: compact ? "14px 14px" : "22px 22px", maskImage: "linear-gradient(115deg, transparent 8%, black 76%, transparent)" }} />
    </div>
  );
}

function AbstractVisual({ compact }: { compact: boolean }) {
  return (
    <div aria-hidden className={cn("relative shrink-0", compact ? "h-24 w-[35%]" : "h-[72%] w-[38%]")}>
      <div className="absolute inset-[5%] rotate-3 rounded-[24px] border" style={{ background: "color-mix(in srgb, var(--slide-panel) 86%, transparent)", borderColor: "var(--slide-border)" }} />
      <div className="absolute left-[5%] top-[6%] flex h-[78%] w-[82%] -rotate-3 flex-col justify-between rounded-[24px] border p-[10%] shadow-2xl" style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)" }}>
        <div className="flex gap-2"><i className="h-2 w-2 rounded-full" style={{ background: "var(--slide-accent)" }} /><i className="h-1.5 w-1/2 rounded-full" style={{ background: "var(--slide-border)" }} /></div>
        <div className="flex h-[55%] items-end gap-[7%]">{[44, 72, 92, 61].map((height, index) => <i className="w-[16%] rounded-t-md" key={height} style={{ height: `${height}%`, background: index === 2 ? "var(--slide-accent)" : "color-mix(in srgb, var(--slide-accent-alt) 55%, var(--slide-border))" }} />)}</div>
      </div>
      <div className="absolute bottom-0 right-0 h-[22%] w-[44%] rounded-xl border shadow-xl" style={{ background: "var(--slide-accent)", borderColor: "var(--slide-border)" }} />
    </div>
  );
}

function ChartGraphic({ slide, compact }: { slide: GeneratedSlide; compact: boolean }) {
  const chart = slide.chart;
  if (!chart || chart.labels.length === 0) return <div className="flex h-full items-center justify-center text-xs" style={{ color: "var(--slide-muted)" }}>차트 데이터를 추가해 주세요.</div>;

  if (chart.chartType === "pie" || chart.chartType === "doughnut") {
    const total = chart.values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
    let angle = 0;
    const colors = ["var(--slide-accent)", "var(--slide-accent-alt)", "var(--slide-muted)", "var(--slide-border)"];
    const stops = chart.values.map((value, index) => { const start = angle; angle += Math.max(0, value) / total * 360; return `${colors[index % colors.length]} ${start}deg ${angle}deg`; });
    return <div className="flex h-full items-center justify-center gap-[10%]"><div className={cn("relative aspect-square rounded-full shadow-xl", compact ? "h-20" : "h-[76%]")} style={{ background: `conic-gradient(${stops.join(",")})` }}>{chart.chartType === "doughnut" ? <i className="absolute inset-[27%] rounded-full" style={{ background: "var(--slide-panel)" }} /> : null}</div><div className="grid gap-2">{chart.labels.slice(0, 5).map((label, index) => <div className="flex items-center gap-2" key={label}><i className="h-2 w-2 rounded-full" style={{ background: colors[index % colors.length] }} /><span className={cn("truncate", compact ? "max-w-20 text-[7px]" : "max-w-40 text-sm")}>{label}</span></div>)}</div></div>;
  }

  return <div className="flex h-full items-end gap-[3%] border-b px-[3%] pt-[5%]" style={{ borderColor: "var(--slide-border)" }}>{chart.labels.map((label, index) => <div className="flex h-full min-w-0 flex-1 flex-col justify-end" key={`${label}-${index}`}>{!compact ? <span className="mb-2 text-center text-sm font-semibold">{formatChartValue(chart.values[index] ?? 0, chart.unit)}</span> : null}<div className="mx-auto w-[64%] min-w-2 rounded-t-lg" style={{ height: `${getChartPercent(chart.values[index] ?? 0, chart.values)}%`, background: index % 2 ? "var(--slide-accent-alt)" : "var(--slide-accent)" }} /><span className={cn("mt-2 truncate text-center", compact ? "text-[6px]" : "text-xs")} style={{ color: "var(--slide-muted)" }}>{label}</span></div>)}</div>;
}

export function SlidePreview({ slide, theme, font, compact = false, editable = false, imageDeckMode = false, imagePending = false, onUpdateSlide, onDeleteSlide }: SlidePreviewProps) {
  const bullets = getVisibleBullets(slide, compact);
  const [leftBullets, rightBullets] = splitBalanced(bullets);
  const [leftHeading, rightHeading] = comparisonHeadings(slide.subtitle);
  const imageOnly = imageDeckMode && (Boolean(slide.imageData) || imagePending) && !slide.textOverlayMode;
  const backgroundImage = Boolean(slide.imageData && (slide.textOverlayMode || slide.type === "title"));
  const vars = tokenToWebCssVars(THEME_COLOR_TOKENS[theme]) as CSSProperties;

  const updateBullet = (index: number, value: string) => onUpdateSlide?.(slide.id, { bullets: slide.bullets.map((bullet, current) => current === index ? value : bullet) });
  const title = editable && onUpdateSlide && !compact ? <SlideEditor className="-mx-2 px-2 py-1" inputClassName="font-bold" onCommit={(value) => onUpdateSlide(slide.id, { title: value })} placeholder="슬라이드 제목" value={slide.title} /> : <>{slide.title}</>;
  const subtitle = slide.subtitle ? (editable && onUpdateSlide && !compact ? <SlideEditor allowEmpty className="-mx-2 px-2 py-1" inputClassName="text-sm" onCommit={(value) => onUpdateSlide(slide.id, { subtitle: value })} placeholder="부제목" value={slide.subtitle} /> : <>{slide.subtitle}</>) : null;
  const bulletNode = (value: string, index: number) => editable && onUpdateSlide && !compact ? <SlideEditor className="-mx-1 px-1 py-0.5" inputClassName="text-sm leading-relaxed" multiline onCommit={(next) => updateBullet(index, next)} placeholder="핵심 메시지" value={value} /> : <>{value}</>;

  const heading = <><div className={cn("font-bold leading-tight tracking-normal", compact ? "text-sm" : "text-3xl")}>{title}</div>{subtitle ? <div className={cn("mt-2 max-w-[88%] leading-relaxed", compact ? "text-[8px]" : "text-sm")} style={{ color: "var(--slide-muted)" }}>{subtitle}</div> : null}</>;

  return (
    <div className={cn("relative aspect-[16/9] w-full overflow-hidden border", compact ? "rounded-[20px] p-4" : "rounded-[30px] p-7 sm:p-9")} data-slide-theme={theme} style={{ ...vars, fontFamily: fontFamilyMap[font], borderColor: "var(--slide-border)", boxShadow: compact ? undefined : "0 34px 100px -48px rgba(15,23,42,.5)" }}>
      {(imageOnly || backgroundImage) && slide.imageData ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img alt="" className={cn("absolute inset-0 h-full w-full", imageOnly ? "object-contain bg-slate-950" : "scale-105 object-cover")} src={slide.imageData} />{backgroundImage && !imageOnly ? <div className="absolute inset-0 bg-slate-950/65" /> : null}</> : null}
      {!imageOnly ? <Decorations compact={compact} /> : null}
      {imageOnly ? <><span className="absolute left-4 top-4 rounded-full bg-black/45 px-2 py-1 text-[9px] font-bold text-white backdrop-blur">{String(slide.slideNumber).padStart(2, "0")}</span>{!slide.imageData ? <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white"><i className="h-7 w-7 animate-spin rounded-full border-2 border-white/20 border-t-cyan-300" /><p className="mt-3 text-xs">AI가 페이지를 구성하는 중...</p></div> : null}</> : (
        <div className={cn("relative z-10 flex h-full min-h-0 flex-col", backgroundImage && "text-white")}>
          <div className="flex shrink-0 items-center justify-between"><div className="flex items-center gap-2"><span className={cn("font-bold tracking-[.18em]", compact ? "text-[7px]" : "text-[9px]")} style={{ color: "var(--slide-accent)" }}>{String(slide.slideNumber).padStart(2, "0")}</span><i className="h-px w-5" style={{ background: "var(--slide-border)" }} /><span className={cn("font-semibold uppercase tracking-[.14em]", compact ? "text-[7px]" : "text-[9px]")} style={{ color: backgroundImage ? "rgba(255,255,255,.7)" : "var(--slide-muted)" }}>{slideTypeLabels[slide.type]}</span></div><i className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--slide-accent-alt)" }} /></div>

          {slide.type === "title" ? <div className="flex min-h-0 flex-1 items-center justify-between gap-[6%]"><div className="min-w-0 flex-1"><p className={cn("mb-3 font-semibold uppercase tracking-[.16em]", compact ? "text-[7px]" : "text-[10px]")} style={{ color: backgroundImage ? "rgba(255,255,255,.75)" : "var(--slide-accent)" }}>Presentation brief</p><div className={cn("font-bold leading-[1.08] tracking-normal", compact ? "text-xl" : "text-4xl sm:text-[2.8rem]")}>{title}</div>{subtitle ? <div className={cn("mt-4 max-w-[92%] leading-relaxed", compact ? "text-[8px]" : "text-sm")} style={{ color: backgroundImage ? "rgba(255,255,255,.78)" : "var(--slide-muted)" }}>{subtitle}</div> : null}<i className={cn("mt-5 block rounded-full", compact ? "h-1 w-12" : "h-1.5 w-20")} style={{ background: "linear-gradient(90deg,var(--slide-accent),var(--slide-accent-alt))" }} /></div>{!backgroundImage ? <AbstractVisual compact={compact} /> : null}</div> : null}

          {slide.type === "section" ? <div className="relative flex min-h-0 flex-1 items-end pb-[5%]"><div className="max-w-[72%]"><p className={cn("font-bold uppercase tracking-[.18em]", compact ? "text-[7px]" : "text-[10px]")} style={{ color: "var(--slide-accent)" }}>Next chapter</p><div className={cn("mt-3 font-bold leading-[1.08] tracking-normal", compact ? "text-2xl" : "text-4xl")}>{title}</div>{subtitle ? <div className={cn("mt-3", compact ? "text-[8px]" : "text-sm")} style={{ color: "var(--slide-muted)" }}>{subtitle}</div> : null}</div><span className={cn("absolute bottom-0 right-0 font-black leading-none tracking-normal", compact ? "text-7xl" : "text-[9rem]")} style={{ color: "color-mix(in srgb,var(--slide-accent) 14%,transparent)" }}>{String(slide.slideNumber).padStart(2, "0")}</span></div> : null}

          {slide.type === "content" ? <div className="flex min-h-0 flex-1 flex-col pt-3">{heading}<div className={cn("mt-4 grid min-h-0 flex-1", compact ? "gap-2" : "gap-4", getContentLayout(bullets) === "feature-cards" ? "" : "grid-cols-2")} style={getContentLayout(bullets) === "feature-cards" ? { gridTemplateColumns: `repeat(${Math.max(1, bullets.length)},minmax(0,1fr))` } : undefined}>{bullets.map((bullet, index) => { const parts = splitBulletText(bullet); return <div className={cn("relative flex flex-col overflow-hidden rounded-[18px] border", compact ? "p-2.5" : "p-5")} key={`${slide.id}-${index}`} style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)" }}><i className="absolute inset-x-0 top-0 h-0.5" style={{ background: index % 2 ? "var(--slide-accent-alt)" : "var(--slide-accent)" }} /><p className={cn("font-black", compact ? "text-[8px]" : "text-xs")} style={{ color: "var(--slide-accent)" }}>{String(index + 1).padStart(2, "0")}</p><div className={cn("mt-4 flex flex-1 items-center leading-relaxed", compact ? "text-[8px]" : "text-[15px]")}>{parts.lead ? <div><b>{parts.lead}</b><span className="mt-2 block font-normal leading-relaxed" style={{ color: "var(--slide-muted)" }}>{parts.detail}</span></div> : bulletNode(bullet, index)}</div></div>; })}</div></div> : null}

          {slide.type === "comparison" ? <div className="flex min-h-0 flex-1 flex-col pt-3">{heading}<div className={cn("mt-4 grid min-h-0 flex-1 grid-cols-2", compact ? "gap-2" : "gap-4")}>{[{ label: leftHeading, items: leftBullets, offset: 0 }, { label: rightHeading, items: rightBullets, offset: leftBullets.length }].map((column, side) => <div className={cn("relative overflow-hidden rounded-[20px] border", compact ? "p-3" : "p-6")} key={column.label} style={{ background: "var(--slide-panel)", borderColor: side ? "var(--slide-accent)" : "var(--slide-border)" }}><i className="absolute inset-x-0 top-0 h-1" style={{ background: side ? "var(--slide-accent)" : "var(--slide-muted)" }} /><div className="flex items-center justify-between"><b className={compact ? "text-[9px]" : "text-base"}>{column.label}</b><span className={cn("flex items-center justify-center rounded-full font-bold", compact ? "h-5 w-5 text-[8px]" : "h-7 w-7 text-xs")} style={{ background: side ? "var(--slide-accent)" : "var(--slide-border)", color: side ? `#${THEME_COLOR_TOKENS[theme].markerText}` : "var(--slide-text)" }}>{side ? "✓" : "–"}</span></div><div className={cn("mt-4 grid", compact ? "gap-1" : "gap-3")}>{column.items.map((bullet, index) => <div className={cn("flex items-start gap-2 leading-relaxed", compact ? "text-[7px]" : "text-[14px]")} key={`${column.label}-${index}`}><i className="mt-[.55em] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: side ? "var(--slide-accent)" : "var(--slide-muted)" }} /><div className="min-w-0 flex-1">{bulletNode(bullet, column.offset + index)}</div></div>)}</div></div>)}</div></div> : null}

          {slide.type === "summary" ? <div className="flex min-h-0 flex-1 flex-col pt-3">{heading}<div className={cn("mt-4 grid min-h-0 flex-1 grid-cols-2", compact ? "gap-2" : "gap-4")}>{bullets.slice(0, 4).map((bullet, index) => <div className={cn("flex items-start rounded-[18px] border", compact ? "gap-2 p-2" : "gap-3 p-5")} key={`${slide.id}-summary-${index}`} style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)" }}><span className={cn("flex shrink-0 items-center justify-center rounded-xl font-black", compact ? "h-6 w-6 text-[8px]" : "h-8 w-8 text-xs")} style={{ background: "color-mix(in srgb,var(--slide-accent) 18%,transparent)", color: "var(--slide-accent)" }}>{index + 1}</span><div className={cn("min-w-0 flex-1 leading-relaxed", compact ? "text-[7px]" : "text-[15px]")}>{bulletNode(bullet, index)}</div></div>)}</div></div> : null}

          {slide.type === "image_content" ? <div className="grid min-h-0 flex-1 grid-cols-[44%_1fr] gap-4 pt-3"><div className="min-h-0">{heading}<div className={cn("mt-4 grid", compact ? "gap-1" : "gap-3")}>{bullets.map((bullet, index) => <div className={cn("flex gap-2 leading-relaxed", compact ? "text-[7px]" : "text-[14px]")} key={`${slide.id}-image-${index}`}><i className="mt-[.55em] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--slide-accent)" }} /><div className="min-w-0 flex-1">{bulletNode(bullet, index)}</div></div>)}</div></div><div className="relative min-h-0 overflow-hidden rounded-[22px] border" style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)" }}>{slide.imageData ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img alt="" className="h-full w-full object-cover" src={slide.imageData} /></> : <div className="relative flex h-full items-center justify-center"><i className="absolute h-[72%] w-[72%] rounded-full border" style={{ borderColor: "var(--slide-border)" }} /><i className="absolute right-[8%] top-[10%] h-[34%] w-[34%] rounded-full" style={{ background: "color-mix(in srgb,var(--slide-accent-alt) 28%,transparent)" }} /><span className={cn("relative flex aspect-square items-center justify-center rounded-full border-4 font-black shadow-xl", compact ? "h-16 text-lg" : "h-[48%] text-4xl")} style={{ background: "var(--slide-accent)", borderColor: "var(--slide-border)", color: `#${THEME_COLOR_TOKENS[theme].markerText}` }}>{String(slide.slideNumber).padStart(2, "0")}</span></div>}</div></div> : null}

          {slide.type === "chart" ? <div className="flex min-h-0 flex-1 flex-col pt-3">{heading}<div className={cn("mt-3 min-h-0 flex-1 rounded-[20px] border", compact ? "p-2" : "p-4")} style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)" }}><ChartGraphic compact={compact} slide={slide} /></div></div> : null}

          {slide.type === "kpi" ? <div className="flex min-h-0 flex-1 flex-col pt-3">{heading}<div className={cn("mt-4 grid min-h-0 flex-1", compact ? "gap-2" : "gap-4", (slide.kpiCards?.length ?? 0) > 3 ? "grid-cols-2" : "grid-cols-3")}>{(slide.kpiCards ?? []).map((card, index) => <div className={cn("relative overflow-hidden rounded-[20px] border", compact ? "p-2.5" : "p-5")} key={`${card.label}-${index}`} style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)" }}><i className="absolute inset-x-0 top-0 h-1" style={{ background: "color-mix(in srgb,var(--slide-accent) 42%,transparent)" }} /><p className={cn("relative font-black tracking-normal", compact ? "text-base" : "text-3xl")} style={{ color: index % 2 ? "var(--slide-accent-alt)" : "var(--slide-accent)" }}>{card.value}</p><b className={cn("relative mt-1 block", compact ? "text-[7px]" : "text-sm")}>{card.label}</b>{card.description ? <p className={cn("relative mt-2 leading-relaxed", compact ? "text-[6px]" : "text-xs")} style={{ color: "var(--slide-muted)" }}>{card.description}</p> : null}</div>)}{(slide.kpiCards?.length ?? 0) === 0 ? <div className="col-span-3 flex items-center justify-center rounded-[20px] border text-xs" style={{ borderColor: "var(--slide-border)", color: "var(--slide-muted)" }}>표시할 지표를 추가해 주세요.</div> : null}</div></div> : null}

          {onDeleteSlide && !compact ? <button aria-label="슬라이드 삭제" className="absolute right-0 top-7 flex h-8 w-8 items-center justify-center rounded-full border opacity-70 hover:opacity-100" onClick={() => onDeleteSlide(slide.id)} style={{ background: "var(--slide-panel)", borderColor: "var(--slide-border)" }} type="button">×</button> : null}
          <div className={cn("absolute bottom-0 left-0 right-0 flex justify-between uppercase tracking-[.12em]", compact ? "text-[5px]" : "text-[7px]")} style={{ color: backgroundImage ? "rgba(255,255,255,.6)" : "var(--slide-muted)" }}><span>SlideForge</span><span>{String(slide.slideNumber).padStart(2, "0")}</span></div>
        </div>
      )}
    </div>
  );
}
