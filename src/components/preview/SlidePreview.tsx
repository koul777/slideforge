"use client";

/* eslint-disable @next/next/no-img-element -- User-provided data URLs must render without an optimization endpoint. */

import { memo, type CSSProperties, type ReactNode } from "react";

import {
  BODY_LINE,
  fitBars,
  fitComparison,
  fitContent,
  fitImageList,
  fitKpi,
  fitPreview,
  fitRound,
  fitSummary,
  PREVIEW,
} from "@/lib/preview-fit";
import { formatChartValue, getComparisonHeadings, splitBalanced, splitBulletText } from "@/lib/slide-design-quality";
import { LINE_HEIGHT } from "@/lib/text-fit";
import { getChartPalette, THEME_COLOR_TOKENS, tokenToWebCssVars } from "@/lib/theme-tokens";
import { cn } from "@/lib/utils";
import {
  fontFamilyMap,
  slideTypeLabels,
  type FontOption,
  type GeneratedSlide,
  type KpiCard,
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
    updates: Partial<Pick<GeneratedSlide, "title" | "subtitle" | "bullets" | "chart" | "kpiCards" | "textOverlayMode">>,
  ) => void;
  onDeleteSlide?: (slideId: string) => void;
}

/** 가로 960 기준 길이를 미리보기 폭에 비례하는 길이로 바꾼다. */
const u = (points: number) => `calc(100cqw * ${points} / ${PREVIEW.width})`;
const type = (size: number, lineHeight = BODY_LINE): CSSProperties => ({ fontSize: u(size), lineHeight });

interface EditOptions {
  placeholder: string;
  multiline?: boolean;
  allowEmpty?: boolean;
  children?: ReactNode;
}

/** 고칠 수 있는 화면이면 편집 칸을, 아니면 글만 그린다. */
type EditText = (value: string, save: (next: string) => boolean | void, options: EditOptions) => ReactNode;

const plainText: EditText = (value, _save, { children }) => children ?? value;
const editText: EditText = (value, save, options) => (
  <SlideEditor
    allowEmpty={options.allowEmpty}
    label={options.placeholder}
    multiline={options.multiline}
    onCommit={save}
    placeholder={options.placeholder}
    value={value}
  >
    {options.children}
  </SlideEditor>
);

function Decorations() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-y-0 right-0" style={{ width: u(125), background: "linear-gradient(90deg, transparent, color-mix(in srgb, var(--slide-accent-alt) 12%, transparent))" }} />
      <div className="absolute left-0 top-0 w-full" style={{ height: u(56), background: "linear-gradient(180deg, color-mix(in srgb, var(--slide-accent) 9%, transparent), transparent)" }} />
      <div className="absolute inset-0 opacity-[0.11]" style={{ backgroundImage: "linear-gradient(var(--slide-muted) .7px, transparent .7px), linear-gradient(90deg, var(--slide-muted) .7px, transparent .7px)", backgroundSize: `${u(19)} ${u(19)}`, maskImage: "linear-gradient(115deg, transparent 8%, black 76%, transparent)" }} />
    </div>
  );
}

function AbstractVisual() {
  return (
    <div aria-hidden className="relative h-[72%] w-[38%] shrink-0">
      <div className="absolute inset-[5%] rotate-3 border" style={{ borderRadius: u(20), background: "color-mix(in srgb, var(--slide-panel) 86%, transparent)", borderColor: "var(--slide-border)" }} />
      <div className="absolute left-[5%] top-[6%] flex h-[78%] w-[82%] -rotate-3 flex-col justify-between border p-[10%] shadow-2xl" style={{ borderRadius: u(20), background: "var(--slide-panel)", borderColor: "var(--slide-border)" }}>
        <div className="flex" style={{ gap: u(7) }}><i className="rounded-full" style={{ width: u(7), height: u(7), background: "var(--slide-accent)" }} /><i className="w-1/2 rounded-full" style={{ height: u(5), background: "var(--slide-border)" }} /></div>
        <div className="flex h-[55%] items-end gap-[7%]">{[44, 72, 92, 61].map((height, index) => <i className="w-[16%] rounded-t-md" key={height} style={{ height: `${height}%`, background: index === 2 ? "var(--slide-accent)" : "color-mix(in srgb, var(--slide-accent-alt) 55%, var(--slide-border))" }} />)}</div>
      </div>
      <div className="absolute bottom-0 right-0 h-[22%] w-[44%] border shadow-xl" style={{ borderRadius: u(11), background: "var(--slide-accent)", borderColor: "var(--slide-border)" }} />
    </div>
  );
}

function Panel({ children, className, pad, radius = 17, style }: { children?: ReactNode; className?: string; pad: number; radius?: number; style?: CSSProperties }) {
  return (
    <div
      className={cn("relative min-h-0 min-w-0 overflow-hidden border", className)}
      style={{ padding: u(pad), borderRadius: u(radius), background: "var(--slide-panel)", borderColor: "var(--slide-border)", color: "var(--slide-text)", ...style }}
    >
      {children}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center justify-center" style={{ ...type(14), color: "var(--slide-muted)" }}>{children}</div>;
}

interface BodyProps {
  slide: GeneratedSlide;
  edit: EditText;
  onUpdate: (updates: Partial<GeneratedSlide>) => void;
}

function bulletEditor({ slide, edit, onUpdate }: BodyProps) {
  return (index: number, children?: ReactNode) =>
    edit(
      slide.bullets[index],
      (next) => onUpdate({ bullets: slide.bullets.map((bullet, current) => (current === index ? next : bullet)) }),
      { placeholder: "핵심 메시지", multiline: true, children },
    );
}

function BulletRow({ children, color, size }: { children: ReactNode; color: string; size: number }) {
  return (
    <div className="flex items-start" style={{ ...type(size), gap: u(10) }}>
      <i className="shrink-0 rounded-full" style={{ width: u(6), height: u(6), marginTop: u((size * BODY_LINE - 6) / 2), background: color }} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function ContentBody(props: BodyProps) {
  const { slide } = props;
  const bullet = bulletEditor(props);
  const fit = fitContent(slide);

  return (
    <div className="grid min-h-0 flex-1" style={{ gap: u(fit.gap), gridTemplateColumns: `repeat(${fit.columns},minmax(0,1fr))`, gridTemplateRows: `repeat(${fit.rows},minmax(0,1fr))` }}>
      {slide.bullets.map((value, index) => {
        const { lead, detail } = splitBulletText(value);
        return (
          <Panel className="flex flex-col" key={`${slide.id}-${index}`} pad={fit.pad}>
            <i className="absolute inset-x-0 top-0" style={{ height: u(2), background: index % 2 ? "var(--slide-accent-alt)" : "var(--slide-accent)" }} />
            <p className="shrink-0 font-black" style={{ ...type(11), color: "var(--slide-accent)" }}>{String(index + 1).padStart(2, "0")}</p>
            <div className={cn("flex min-h-0 flex-1", fit.dense ? "items-start" : "items-center")} style={type(fit.detail)}>
              {bullet(index, lead ? (
                <>
                  <b className="block" style={type(fit.lead)}>{lead}</b>
                  <span className="block" style={{ marginTop: u(4), color: "var(--slide-muted)" }}>{detail}</span>
                </>
              ) : undefined)}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

function ComparisonBody(props: BodyProps & { markerText: string }) {
  const { slide, markerText } = props;
  const bullet = bulletEditor(props);
  const fit = fitComparison(slide);
  const headings = getComparisonHeadings(slide.subtitle);
  const [left, right] = splitBalanced(slide.bullets);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-2" style={{ gap: u(16) }}>
      {[{ items: left, offset: 0 }, { items: right, offset: left.length }].map((column, side) => (
        <Panel key={side} pad={20} style={side ? { borderColor: "var(--slide-accent)" } : undefined}>
          <i className="absolute inset-x-0 top-0" style={{ height: u(4), background: side ? "var(--slide-accent)" : "var(--slide-muted)" }} />
          <div className="flex items-center justify-between" style={{ gap: u(12), minHeight: u(fit.headingH) }}>
            <b style={type(fit.heading)}>{headings[side]}</b>
            <span className="flex shrink-0 items-center justify-center rounded-full font-bold" style={{ ...type(11), width: u(24), height: u(24), background: side ? "var(--slide-accent)" : "var(--slide-border)", color: side ? `#${markerText}` : "var(--slide-text)" }}>{side ? "✓" : "–"}</span>
          </div>
          <div className="grid" style={{ marginTop: u(12), gap: u(10) }}>
            {column.items.map((_, index) => (
              <BulletRow color={side ? "var(--slide-accent)" : "var(--slide-muted)"} key={index} size={fit.bullet}>{bullet(column.offset + index)}</BulletRow>
            ))}
          </div>
        </Panel>
      ))}
    </div>
  );
}

function SummaryBody(props: BodyProps) {
  const { slide } = props;
  const bullet = bulletEditor(props);
  const fit = fitSummary(slide);

  return (
    <div className="grid min-h-0 flex-1" style={{ gap: u(fit.gap), gridTemplateColumns: `repeat(${fit.columns},minmax(0,1fr))`, gridTemplateRows: `repeat(${fit.rows},minmax(0,1fr))` }}>
      {slide.bullets.map((_, index) => (
        <Panel className="flex items-center" key={`${slide.id}-${index}`} pad={10} style={{ gap: u(12), paddingInline: u(16) }}>
          <span className="flex shrink-0 items-center justify-center font-black" style={{ ...type(11), width: u(28), height: u(28), borderRadius: u(9), background: "color-mix(in srgb,var(--slide-accent) 18%,transparent)", color: "var(--slide-accent)" }}>{index + 1}</span>
          <div className="min-w-0 flex-1" style={type(fit.bullet)}>{bullet(index)}</div>
        </Panel>
      ))}
    </div>
  );
}

function ImageBody({ slide, markerText }: { slide: GeneratedSlide; markerText: string }) {
  return (
    <Panel pad={0} radius={19}>
      {slide.imageData ? <img alt="" className="h-full w-full object-cover" src={slide.imageData} /> : (
        <div className="relative flex h-full items-center justify-center">
          <i className="absolute h-[72%] w-[72%] rounded-full border" style={{ borderColor: "var(--slide-border)" }} />
          <i className="absolute right-[8%] top-[10%] h-[34%] w-[34%] rounded-full" style={{ background: "color-mix(in srgb,var(--slide-accent-alt) 28%,transparent)" }} />
          <span className="relative flex aspect-square h-[48%] items-center justify-center rounded-full border-4 font-black shadow-xl" style={{ ...type(34), background: "var(--slide-accent)", borderColor: "var(--slide-border)", color: `#${markerText}` }}>{String(slide.slideNumber).padStart(2, "0")}</span>
        </div>
      )}
    </Panel>
  );
}

function parseNumber(text: string, unit = "") {
  const digits = text.replace(unit, "").replace(/[,\s]/g, "");
  const value = digits ? Number(digits) : Number.NaN;
  return Number.isFinite(value) ? value : null;
}

function ChartBody({ slide, edit, onUpdate, colors }: BodyProps & { colors: string[] }) {
  const { chart } = slide;

  if (!chart || chart.labels.length === 0) {
    return <Panel className="flex-1" pad={18}><Empty>차트 데이터를 추가해 주세요.</Empty></Panel>;
  }

  const label = (index: number) => edit(
    chart.labels[index],
    (next) => onUpdate({ chart: { ...chart, labels: chart.labels.map((item, at) => (at === index ? next : item)) } }),
    { placeholder: "항목 이름" },
  );
  const value = (index: number) => edit(
    String(chart.values[index]),
    (next) => {
      const number = parseNumber(next, chart.unit);
      if (number === null) return false;
      onUpdate({ chart: { ...chart, values: chart.values.map((item, at) => (at === index ? number : item)) } });
      return true;
    },
    { placeholder: "값", children: formatChartValue(chart.values[index], chart.unit) },
  );

  if (chart.chartType === "pie" || chart.chartType === "doughnut") {
    const fit = fitRound(slide, chart);
    const total = chart.values.reduce((sum, item) => sum + Math.max(0, item), 0) || 1;
    let angle = 0;
    const stops = chart.values.map((item, index) => {
      const start = angle;
      angle += (Math.max(0, item) / total) * 360;
      return `${colors[index % colors.length]} ${start}deg ${angle}deg`;
    });

    return (
      <Panel className="flex flex-1 items-center justify-between" pad={18}>
        <div className="relative shrink-0 rounded-full shadow-xl" style={{ width: u(fit.diameter), height: u(fit.diameter), marginLeft: u(24), background: `conic-gradient(${stops.join(",")})` }}>
          {chart.chartType === "doughnut" ? <i className="absolute inset-[27%] rounded-full" style={{ background: "var(--slide-panel)" }} /> : null}
        </div>
        <div className="grid grid-flow-col" style={{ ...type(fit.label), width: "52%", gap: `${u(4)} ${u(12)}`, gridTemplateColumns: `repeat(${fit.columns},minmax(0,1fr))`, gridTemplateRows: `repeat(${fit.rows},auto)` }}>
          {chart.labels.map((_, index) => (
            <div className="flex items-start" key={index} style={{ gap: u(8) }}>
              <i className="shrink-0" style={{ width: u(9), height: u(9), marginTop: u((fit.label * BODY_LINE - 9) / 2), background: colors[index % colors.length] }} />
              <div className="min-w-0">{label(index)}</div>
              <b className="shrink-0 whitespace-nowrap">{value(index)}</b>
            </div>
          ))}
        </div>
      </Panel>
    );
  }

  const fit = fitBars(slide, chart);
  const center = (index: number) => ((index + 0.5) / chart.labels.length) * 100;

  return (
    <Panel className="flex-1" pad={18}>
      <div className="relative h-full">
        <i className="absolute inset-x-0 border-t" style={{ top: u(fit.zero), borderColor: "var(--slide-border)" }} />
        {chart.chartType === "line" ? (
          <svg aria-hidden className="absolute inset-x-0 w-full overflow-visible" preserveAspectRatio="none" style={{ top: u(fit.valueH), height: u(fit.plot) }} viewBox={`0 0 100 ${fit.plot}`}>
            <polyline fill="none" points={fit.tops.map((top, index) => `${center(index)},${top - fit.valueH}`).join(" ")} stroke={colors[0]} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </svg>
        ) : null}
        {chart.labels.map((_, index) => {
          const top = fit.tops[index];
          const isNegative = chart.values[index] < 0;
          return (
            <div className="absolute inset-y-0 text-center" key={index} style={{ left: `${center(index)}%`, width: u(fit.step), transform: "translateX(-50%)" }}>
              {chart.chartType === "line"
                ? <i className="absolute rounded-full" style={{ left: `calc(50% - ${u(4)})`, top: u(top - 4), width: u(8), height: u(8), background: colors[0] }} />
                : <i className="absolute left-[18%] right-[18%] rounded-sm" style={{ top: u(Math.min(top, fit.zero)), height: u(Math.max(Math.abs(fit.zero - top), 1)), background: colors[index % colors.length] }} />}
              <div className="absolute inset-x-0 whitespace-nowrap font-semibold [&_button]:text-center" style={{ ...type(fit.value), top: u(isNegative ? top + 2 : top - fit.valueH) }}>{value(index)}</div>
              <div className="absolute inset-x-[3%] bottom-0 [&_button]:text-center" style={{ ...type(fit.label), height: u(fit.labelH), color: "var(--slide-muted)" }}>{label(index)}</div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function KpiBody({ slide, edit, onUpdate }: BodyProps) {
  const cards = slide.kpiCards ?? [];

  if (cards.length === 0) {
    return <Panel className="flex-1" pad={18}><Empty>표시할 지표를 추가해 주세요.</Empty></Panel>;
  }

  const fit = fitKpi(slide);
  const save = (index: number, updates: Partial<KpiCard>) => onUpdate({ kpiCards: cards.map((card, at) => (at === index ? { ...card, ...updates } : card)) });

  return (
    <div className="grid min-h-0 flex-1" style={{ gap: u(fit.gap), gridTemplateColumns: `repeat(${fit.columns},minmax(0,1fr))`, gridTemplateRows: `repeat(${fit.rows},minmax(0,1fr))` }}>
      {cards.map((card, index) => (
        <Panel key={index} pad={fit.pad}>
          <i className="absolute inset-x-0 top-0" style={{ height: u(4), background: "color-mix(in srgb,var(--slide-accent) 42%,transparent)" }} />
          <div className="font-black" style={{ ...type(fit.value, LINE_HEIGHT), color: index % 2 ? "var(--slide-accent-alt)" : "var(--slide-accent)" }}>{edit(card.value, (value) => save(index, { value }), { placeholder: "값" })}</div>
          <div className="font-bold" style={{ ...type(fit.label), marginTop: u(4) }}>{edit(card.label, (label) => save(index, { label }), { placeholder: "지표 이름" })}</div>
          {card.description ? <div style={{ ...type(fit.detail), marginTop: u(6), color: "var(--slide-muted)" }}>{edit(card.description, (description) => save(index, { description }), { placeholder: "설명", multiline: true, allowEmpty: true })}</div> : null}
        </Panel>
      ))}
    </div>
  );
}

export const SlidePreview = memo(function SlidePreview({ slide, theme, font, compact = false, editable = false, imageDeckMode = false, imagePending = false, onUpdateSlide, onDeleteSlide }: SlidePreviewProps) {
  const imageOnly = imageDeckMode && (Boolean(slide.imageData) || imagePending) && !slide.textOverlayMode;
  const backgroundImage = Boolean(slide.imageData && (slide.textOverlayMode || slide.type === "title"));
  const tokens = THEME_COLOR_TOKENS[theme];
  const vars = tokenToWebCssVars(tokens) as CSSProperties;
  const isEditable = editable && Boolean(onUpdateSlide) && !compact;
  const edit = isEditable ? editText : plainText;
  const onUpdate = (updates: Partial<GeneratedSlide>) => onUpdateSlide?.(slide.id, updates);
  const onImage = (color: string) => (backgroundImage ? "rgba(255,255,255,.78)" : color);
  const pageNumber = String(slide.slideNumber).padStart(2, "0");

  const fit = fitPreview(slide, !backgroundImage);
  const title = (
    <div className="font-bold tracking-normal" style={type(fit.title, LINE_HEIGHT)}>
      {edit(slide.title, (next) => onUpdate({ title: next }), { placeholder: "슬라이드 제목" })}
    </div>
  );
  const subtitle = slide.subtitle ? (
    <div style={{ ...type(fit.subtitle), marginTop: u(6), color: onImage("var(--slide-muted)") }}>
      {edit(slide.subtitle, (next) => onUpdate({ subtitle: next }), { placeholder: "부제목", allowEmpty: true })}
    </div>
  ) : null;
  const body = { slide, edit, onUpdate };
  const bullet = bulletEditor(body);

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden border [container-type:inline-size]" data-slide-theme={theme} style={{ ...vars, fontFamily: fontFamilyMap[font], borderRadius: compact ? 16 : 26, borderColor: "var(--slide-border)", boxShadow: compact ? undefined : "0 34px 100px -48px rgba(15,23,42,.5)" }}>
      {(imageOnly || backgroundImage) && slide.imageData ? <><img alt="" className={cn("absolute inset-0 h-full w-full", imageOnly ? "object-contain bg-slate-950" : "object-cover")} src={slide.imageData} />{backgroundImage && !imageOnly ? <div className="absolute inset-0 bg-slate-950/65" /> : null}</> : null}
      {!imageOnly ? <Decorations /> : null}
      {imageOnly ? <><span className="absolute left-4 top-4 rounded-full bg-black/45 px-2 py-1 text-[9px] font-bold text-white backdrop-blur">{pageNumber}</span>{!slide.imageData ? <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white"><i className="h-7 w-7 animate-spin rounded-full border-2 border-white/20 border-t-cyan-300" /><p className="mt-3 text-xs">AI가 페이지를 구성하는 중...</p></div> : null}</> : (
        <div className="absolute inset-0 [overflow-wrap:anywhere] [word-break:keep-all]" style={{ color: backgroundImage ? "#fff" : "var(--slide-text)" }}>
          <div className="absolute flex items-center justify-between" style={{ ...type(9, 1.5), left: u(PREVIEW.padding), right: u(PREVIEW.padding), top: u(32) }}>
            <div className="flex items-center" style={{ gap: u(7) }}>
              <span className="font-bold tracking-[.18em]" style={{ color: "var(--slide-accent)" }}>{pageNumber}</span>
              <i style={{ width: u(17), height: 1, background: "var(--slide-border)" }} />
              <span className="font-semibold uppercase tracking-[.14em]" style={{ color: onImage("var(--slide-muted)") }}>{slideTypeLabels[slide.type]}</span>
            </div>
            <i className="rounded-full" style={{ width: u(5), height: u(5), background: "var(--slide-accent-alt)" }} />
          </div>

          <div className="absolute flex flex-col" style={{ left: u(PREVIEW.padding), right: u(PREVIEW.padding), top: u(PREVIEW.top), height: u(PREVIEW.bodyHeight), gap: slide.type === "title" || slide.type === "section" ? undefined : u(16) }}>
            {slide.type === "title" ? (
              <div className="flex min-h-0 flex-1 items-center justify-between">
                <div style={{ width: backgroundImage ? "90%" : "56%" }}>
                  <p className="font-semibold uppercase tracking-[.16em]" style={{ ...type(10), marginBottom: u(10), color: onImage("var(--slide-accent)") }}>Presentation brief</p>
                  {title}
                  {subtitle}
                  <i className="block rounded-full" style={{ width: u(70), height: u(5), marginTop: u(17), background: "linear-gradient(90deg,var(--slide-accent),var(--slide-accent-alt))" }} />
                </div>
                {!backgroundImage ? <AbstractVisual /> : null}
              </div>
            ) : null}

            {slide.type === "section" ? (
              <div className="relative flex min-h-0 flex-1 items-end pb-[3%]">
                <span aria-hidden className="absolute bottom-0 right-0 font-black tracking-normal" style={{ ...type(125, 1), color: "color-mix(in srgb,var(--slide-accent) 14%,transparent)" }}>{pageNumber}</span>
                <div className="relative w-[72%]">
                  <p className="font-bold uppercase tracking-[.18em]" style={{ ...type(10), marginBottom: u(8), color: "var(--slide-accent)" }}>Next chapter</p>
                  {title}
                  {subtitle}
                </div>
              </div>
            ) : null}

            {slide.type === "image_content" ? (
              <div className="grid min-h-0 flex-1 grid-cols-[43%_1fr]" style={{ gap: u(20) }}>
                <div className="flex min-h-0 flex-col" style={{ gap: u(16) }}>
                  <div>{title}{subtitle}</div>
                  <div className="grid" style={{ gap: u(10) }}>{slide.bullets.map((_, index) => <BulletRow color="var(--slide-accent)" key={index} size={fitImageList(slide)}>{bullet(index)}</BulletRow>)}</div>
                </div>
                <ImageBody markerText={tokens.markerText} slide={slide} />
              </div>
            ) : null}

            {["content", "comparison", "summary", "chart", "kpi"].includes(slide.type) ? <div className="shrink-0">{title}{subtitle}</div> : null}
            {slide.type === "content" ? <ContentBody {...body} /> : null}
            {slide.type === "comparison" ? <ComparisonBody {...body} markerText={tokens.markerText} /> : null}
            {slide.type === "summary" ? <SummaryBody {...body} /> : null}
            {slide.type === "chart" ? <ChartBody {...body} colors={getChartPalette(tokens).map((color) => `#${color}`)} /> : null}
            {slide.type === "kpi" ? <KpiBody {...body} /> : null}
          </div>

          {onDeleteSlide && !compact ? <button aria-label="슬라이드 삭제" className="absolute flex h-7 w-7 items-center justify-center rounded-full border opacity-70 hover:opacity-100" onClick={() => onDeleteSlide(slide.id)} style={{ right: u(PREVIEW.padding + 14), top: u(22), background: "var(--slide-panel)", borderColor: "var(--slide-border)", color: "var(--slide-text)" }} type="button">×</button> : null}
          <div className="absolute flex justify-between uppercase tracking-[.12em]" style={{ ...type(7), left: u(PREVIEW.padding), right: u(PREVIEW.padding), bottom: u(12), color: onImage("var(--slide-muted)") }}><span>SlideForge</span><span>{pageNumber}</span></div>
        </div>
      )}
    </div>
  );
});
