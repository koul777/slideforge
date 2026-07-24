"use client";

import { useEffect, useRef, useState } from "react";

import { SlidePreview } from "@/components/preview/SlidePreview";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { OptionCard, SectionLabel } from "@/components/wizard/OptionCard";
import { cn } from "@/lib/utils";
import { BUILTIN_BRAND_PRESETS, parseUploadedBrandPreset, type BrandPreset } from "@/lib/brand-presets";
import { loadBrandLibrary, removeBrandFromLibrary, saveBrandToLibrary } from "@/lib/brand-library-store";
import {
  deckTemplates,
  getTemplatesForRenderMode,
  imageDeckTemplates,
  type DeckTemplate,
} from "@/lib/deck-templates";
import { useSlideStore } from "@/store/useSlideStore";
import {
  deckRenderModeLabels,
  fontFamilyMap,
  fontOptions,
  themeOptions,
  toneLabels,
  visualStyleDescriptions,
  visualStyleLabels,
  type FontOption,
  type GeneratedSlide,
  type ThemeOption,
  type VisualStyle,
} from "@/types";

function buildThemeSampleSlides(option: ThemeOption): GeneratedSlide[] {
  return [
    {
      id: `${option.id}-sample-title`,
      slideNumber: 1,
      type: "title",
      title: option.sampleTitle,
      subtitle: option.sampleBody,
      bullets: [],
      notes: `${option.name} 테마의 타이틀 슬라이드 예시입니다.`,
    },
    {
      id: `${option.id}-sample-content`,
      slideNumber: 2,
      type: "content",
      title: `${option.sampleEyebrow} Overview`,
      subtitle: `${option.name} 테마의 기본 콘텐츠 구조`,
      bullets: option.sampleBullets,
      notes: `${option.name} 테마의 콘텐츠 슬라이드 예시입니다.`,
    },
    {
      id: `${option.id}-sample-section`,
      slideNumber: 3,
      type: "section",
      title: option.sampleEyebrow,
      subtitle: `${option.name} Style Transition`,
      bullets: [],
      notes: `${option.name} 테마의 섹션 전환 슬라이드 예시입니다.`,
    },
    {
      id: `${option.id}-sample-summary`,
      slideNumber: 4,
      type: "summary",
      title: "Summary",
      subtitle: "핵심만 남기는 마무리 화면",
      bullets: option.sampleBullets,
      notes: `${option.name} 테마의 요약 슬라이드 예시입니다.`,
    },
  ];
}

function ThemeChooserCard({
  option,
  active,
  font,
  onSelect,
}: {
  option: ThemeOption;
  active: boolean;
  font: FontOption;
  onSelect: () => void;
}) {
  const samples = buildThemeSampleSlides(option);

  return (
    <button
      className={cn(
        "rounded-xl border p-3 text-left transition-all",
        active
          ? "border-ember bg-ember-tint shadow-[0_0_0_1px_#F4581C]"
          : "border-hairline bg-white hover:border-ink-950/25",
      )}
      onClick={onSelect}
      type="button"
    >
      <div className="grid gap-2">
        <SlidePreview compact font={font} slide={samples[0]} theme={option.id} />
        <div className="grid grid-cols-2 gap-2">
          <SlidePreview compact font={font} slide={samples[1]} theme={option.id} />
          <SlidePreview compact font={font} slide={samples[3]} theme={option.id} />
        </div>
      </div>

      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink-950">{option.name}</p>
          <p className="mt-1 text-xs leading-5 text-ink-950/50">{option.description}</p>
        </div>
        <span
          className={cn(
            "mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-full border transition",
            active ? "border-ember bg-ember" : "border-ink-950/20 bg-white",
          )}
        >
          {active ? (
            <svg fill="none" height="9" viewBox="0 0 24 24" width="9">
              <path d="M5 12.5 10 17.5 19 7" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.4" />
            </svg>
          ) : null}
        </span>
      </div>
    </button>
  );
}

function TemplateChooserCard({
  template,
  active,
  onSelect,
}: {
  template: DeckTemplate;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={cn(
        "rounded-xl border p-3 text-left transition-all",
        active
          ? "border-ember bg-ember-tint shadow-[0_0_0_1px_#F4581C]"
          : "border-hairline bg-white hover:border-ink-950/25",
      )}
      onClick={onSelect}
      type="button"
    >
      <div className="grid gap-2">
        <TemplatePreviewTile template={template} variant="hero" />
        <div className="grid grid-cols-2 gap-2">
          <TemplatePreviewTile template={template} variant="cards" />
          <TemplatePreviewTile template={template} variant="kpi" />
        </div>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink-950">{template.name}</p>
          <p className="mt-1 text-xs leading-5 text-ink-950/50">{template.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[template.deckFormat, template.visualStyle, `${template.suggestedSlideCount}장`].map((item) => (
              <span
                className="rounded-full bg-paper-soft px-2 py-0.5 text-[10px] font-semibold text-ink-950/55"
                key={item}
              >
                {item}
              </span>
            ))}
          </div>
        </div>
        <span
          className={cn(
            "mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-full border transition",
            active ? "border-ember bg-ember" : "border-ink-950/20 bg-white",
          )}
        >
          {active ? (
            <svg fill="none" height="9" viewBox="0 0 24 24" width="9">
              <path d="M5 12.5 10 17.5 19 7" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.4" />
            </svg>
          ) : null}
        </span>
      </div>
    </button>
  );
}

function TemplatePreviewTile({
  template,
  variant,
}: {
  template: DeckTemplate;
  variant: "hero" | "cards" | "kpi";
}) {
  const option = themeOptions.find((item) => item.id === template.theme) ?? themeOptions[1];
  const dark = ["modern-dark", "corporate-navy", "gradient-blue", "nature-green"].includes(template.theme);
  const panelClass = dark ? "bg-white/90" : "bg-white/80";
  const lineClass = dark ? "bg-white/55" : "bg-slate-900/18";
  const titleClass = dark ? "text-white" : "text-slate-950";
  const bodyClass = dark ? "text-white/70" : "text-slate-500";

  if (variant === "cards") {
    return (
      <div className={cn("aspect-[16/9] overflow-hidden rounded-lg border border-black/5 p-2", option.surfaceClass)}>
        <div className="grid h-full grid-cols-2 gap-1.5">
          {[0, 1, 2, 3].map((item) => (
            <div className={cn("rounded-md p-1.5 shadow-sm", panelClass)} key={item}>
              <div className={cn("h-1.5 w-5 rounded-full", item % 2 ? "bg-cyan-400" : "bg-blue-500")} />
              <div className="mt-1.5 h-1.5 rounded-full bg-slate-900/55" />
              <div className="mt-1 h-1 rounded-full bg-slate-900/18" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "kpi") {
    return (
      <div className={cn("aspect-[16/9] overflow-hidden rounded-lg border border-black/5 p-2", option.surfaceClass)}>
        <div className="grid h-full grid-cols-3 gap-1.5">
          {["3x", "92", "1"].map((item, index) => (
            <div className={cn("flex flex-col justify-between rounded-md p-1.5 shadow-sm", panelClass)} key={item}>
              <span className={cn("text-[10px] font-black leading-none", index === 1 ? "text-cyan-500" : "text-blue-600")}>
                {item}
              </span>
              <span className="h-1 rounded-full bg-slate-900/18" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative aspect-[16/9] overflow-hidden rounded-lg border border-black/5 p-3", option.surfaceClass)}>
      <div className="absolute right-3 top-3 grid h-10 w-10 grid-cols-2 gap-1 opacity-80">
        <span className="rounded-sm bg-white/80" />
        <span className="rounded-sm bg-cyan-300" />
        <span className="rounded-sm bg-blue-500" />
        <span className="rounded-sm bg-white/55" />
      </div>
      <p className={cn("max-w-[74%] truncate text-[10px] font-black leading-none", titleClass)}>
        {template.name}
      </p>
      <div className="mt-2 space-y-1">
        <div className={cn("h-1.5 w-[70%] rounded-full", lineClass)} />
        <div className={cn("h-1.5 w-[48%] rounded-full", lineClass)} />
      </div>
      <div className="absolute bottom-2 left-3 right-3 grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((item) => (
          <div className={cn("h-5 rounded-md", panelClass)} key={item} />
        ))}
      </div>
      <span className={cn("absolute bottom-8 left-3 text-[7px] font-bold uppercase tracking-normal", bodyClass)}>
        {template.deckFormat}
      </span>
    </div>
  );
}

export function Step3Design() {
  const {
    applyBrandPreset,
    brandPresetId,
    deckFormat,
    deckRenderMode,
    font,
    setDeckFormat,
    setDeckRenderMode,
    setFont,
    setSlideCount,
    setStylePrompt,
    setTheme,
    setTone,
    setVisualStyle,
    slideCount,
    stylePrompt,
    theme,
    title,
    tone,
    visualStyle,
  } = useSlideStore((state) => ({
    title: state.title,
    tone: state.tone,
    slideCount: state.slideCount,
    theme: state.theme,
    font: state.font,
    brandPresetId: state.brandPresetId,
    deckFormat: state.deckFormat,
    deckRenderMode: state.deckRenderMode,
    visualStyle: state.visualStyle,
    stylePrompt: state.stylePrompt,
    setTheme: state.setTheme,
    setFont: state.setFont,
    setTone: state.setTone,
    setSlideCount: state.setSlideCount,
    setDeckFormat: state.setDeckFormat,
    setDeckRenderMode: state.setDeckRenderMode,
    setVisualStyle: state.setVisualStyle,
    setStylePrompt: state.setStylePrompt,
    applyBrandPreset: state.applyBrandPreset,
  }));

  const brandUploadRef = useRef<HTMLInputElement>(null);
  const pptxUploadRef = useRef<HTMLInputElement>(null);
  const [brandUploadError, setBrandUploadError] = useState<string | null>(null);
  const [pptxUploadError, setPptxUploadError] = useState<string | null>(null);
  const [isParsingPptx, setIsParsingPptx] = useState(false);
  const [customBrands, setCustomBrands] = useState<BrandPreset[]>([]);
  const [lastParsedSummary, setLastParsedSummary] = useState<string | null>(null);

  useEffect(() => {
    void loadBrandLibrary().then(setCustomBrands);
  }, []);

  const allBrandPresets = [...BUILTIN_BRAND_PRESETS, ...customBrands.filter((item) => !BUILTIN_BRAND_PRESETS.some((b) => b.id === item.id))];

  const handleApplyAndSave = async (preset: BrandPreset) => {
    applyBrandPreset(preset);
    const next = await saveBrandToLibrary(preset);
    setCustomBrands(next.filter((item) => item.source !== "builtin"));
  };

  const handleRemoveCustomBrand = async (presetId: string) => {
    const next = await removeBrandFromLibrary(presetId);
    setCustomBrands(next);
  };

  const handleBrandUpload = async (file: File) => {
    try {
      setBrandUploadError(null);
      const text = await file.text();
      const preset = parseUploadedBrandPreset(JSON.parse(text));
      applyBrandPreset(preset);
      void saveBrandToLibrary(preset).then((next) => setCustomBrands(next));
    } catch (error) {
      setBrandUploadError(
        error instanceof Error ? error.message : "브랜드 JSON을 읽지 못했습니다.",
      );
    }
  };

  const handlePptxBrandUpload = async (file: File) => {
    try {
      setPptxUploadError(null);
      setLastParsedSummary(null);
      setIsParsingPptx(true);

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/parse-brand-pptx", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as {
        preset?: BrandPreset;
        parsed?: { dominantColors?: string[]; fontHints?: string[] };
        error?: string;
      };

      if (!response.ok || !data.preset) {
        throw new Error(data.error || "PPTX 브랜드 파싱 실패");
      }

      await handleApplyAndSave(data.preset);

      const colors = data.parsed?.dominantColors?.slice(0, 3).map((c) => `#${c}`).join(", ") || "";
      const fonts = data.parsed?.fontHints?.slice(0, 2).join(", ") || "";
      setLastParsedSummary(`색상 ${colors}${fonts ? ` · 서체 ${fonts}` : ""}`);
    } catch (error) {
      setPptxUploadError(error instanceof Error ? error.message : "PPTX 업로드 실패");
    } finally {
      setIsParsingPptx(false);
    }
  };

  const activeTemplates = getTemplatesForRenderMode(deckRenderMode);

  const applyTemplate = (templateId: string) => {
    const template = [...deckTemplates, ...imageDeckTemplates].find((item) => item.id === templateId);

    if (!template) {
      return;
    }

    setTheme(template.theme);
    setTone(template.tone);
    setDeckFormat(template.deckFormat);
    setVisualStyle(template.visualStyle);
    setDeckRenderMode(template.deckRenderMode);
    setStylePrompt(template.stylePrompt);
    setSlideCount(template.suggestedSlideCount);
  };

  const selectedTheme = themeOptions.find((item) => item.id === theme) ?? themeOptions[0];
  const selectedThemeSamples = buildThemeSampleSlides(selectedTheme);
  const isImageDeck = deckRenderMode === "image-deck";

  const brandKitSection = (
    <div className="space-y-3">
      <SectionLabel>Brand Kit</SectionLabel>
      <div className="rounded-xl border border-hairline bg-white p-4">
        <p className="text-[13px] leading-5 text-ink-950/50">
          {isImageDeck
            ? "브랜드 색·톤 힌트를 추출해 이미지 프롬프트에 반영합니다."
            : "PPTX·JSON을 업로드하면 색상과 서체 힌트를 추출해 적용합니다. 라이브러리는 브라우저에 저장됩니다."}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {allBrandPresets.map((preset) => {
            const active = brandPresetId === preset.id;
            const isCustom = preset.source === "upload";

            return (
              <div key={preset.id} className="relative">
                <button
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-2.5 text-left transition",
                    active
                      ? "border-ember bg-ember-tint shadow-[0_0_0_1px_#F4581C]"
                      : "border-hairline bg-white hover:border-ink-950/25",
                  )}
                  onClick={() => applyBrandPreset(preset)}
                  type="button"
                >
                  <p className="text-[13px] font-semibold text-ink-950">{preset.name}</p>
                  <p className="mt-0.5 text-xs leading-5 text-ink-950/50">{preset.description}</p>
                  {preset.dominantColors?.length ? (
                    <div className="mt-2 flex gap-1">
                      {preset.dominantColors.slice(0, 4).map((color) => (
                        <span
                          key={color}
                          className="h-3 w-3 rounded-full border border-ink-950/10"
                          style={{ backgroundColor: `#${color}` }}
                        />
                      ))}
                    </div>
                  ) : null}
                </button>
                {isCustom && !BUILTIN_BRAND_PRESETS.some((b) => b.id === preset.id) ? (
                  <button
                    className="absolute right-2 top-2 rounded-full bg-ink-950/5 px-2 py-0.5 text-[10px] text-ink-950/60 hover:bg-ink-950/10"
                    onClick={() => void handleRemoveCustomBrand(preset.id)}
                    type="button"
                  >
                    삭제
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];

              if (file) {
                void handleBrandUpload(file);
              }

              event.target.value = "";
            }}
            ref={brandUploadRef}
            type="file"
          />
          <input
            accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];

              if (file) {
                void handlePptxBrandUpload(file);
              }

              event.target.value = "";
            }}
            ref={pptxUploadRef}
            type="file"
          />
          <Button onClick={() => brandUploadRef.current?.click()} size="sm" type="button" variant="secondary">
            JSON 업로드
          </Button>
          <Button
            disabled={isParsingPptx}
            onClick={() => pptxUploadRef.current?.click()}
            size="sm"
            type="button"
            variant="secondary"
          >
            {isParsingPptx ? "PPTX 분석 중..." : "PPTX 업로드"}
          </Button>
          {brandUploadError ? <p className="text-sm text-red-600">{brandUploadError}</p> : null}
          {pptxUploadError ? <p className="text-sm text-red-600">{pptxUploadError}</p> : null}
          {lastParsedSummary ? <p className="text-sm text-emerald-700">추출 완료: {lastParsedSummary}</p> : null}
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-3">
        <SectionLabel>Design Systems</SectionLabel>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {activeTemplates.map((template) => {
            const active =
              template.theme === theme &&
              template.tone === tone &&
              template.deckFormat === deckFormat &&
              template.visualStyle === visualStyle &&
              template.deckRenderMode === deckRenderMode &&
              template.stylePrompt === stylePrompt;

            return (
              <TemplateChooserCard
                key={template.id}
                active={active}
                onSelect={() => applyTemplate(template.id)}
                template={template}
              />
            );
          })}
        </div>
        <p className="text-[13px] leading-5 text-ink-950/45">
          {isImageDeck
            ? `${deckRenderModeLabels["image-deck"]} — 선택한 디자인 시스템이 모든 이미지 프롬프트의 색상, 간격, 카드 구조, 타이포 스케일을 고정합니다.`
            : "선택한 디자인 시스템이 outline, 슬라이드 문장, PPTX 카드·차트 구성 지시에 함께 반영됩니다."}
        </p>
      </div>

      <div className="space-y-3">
        <SectionLabel>Design Lock</SectionLabel>
        <div className="rounded-xl border border-hairline bg-white p-4">
          <Label className="text-sm font-semibold text-ink-950" htmlFor="global-design-prompt">
            덱 전체 디자인 지시
          </Label>
          <p className="mt-1 text-[13px] leading-5 text-ink-950/50">
            선택한 디자인 시스템의 색상, 카드 구조, 차트 문법, 타이포 스케일입니다. 이 내용이 아웃라인·슬라이드 생성·이미지 프롬프트에 같이 전달됩니다.
          </p>
          <Textarea
            className="mt-3 min-h-[132px] text-[15px] leading-7"
            id="global-design-prompt"
            onChange={(event) => setStylePrompt(event.target.value)}
            placeholder="예: white canvas, cobalt accent, 2x2 insight cards, native charts, big action title, readable Korean body"
            rows={5}
            value={stylePrompt}
          />
        </div>
      </div>

      {isImageDeck ? (
        <>
          <div className="space-y-3">
            <SectionLabel>Visual Direction</SectionLabel>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["professional", "creative", "bold-playful", "minimal"] as VisualStyle[]).map((style) => (
                <OptionCard
                  key={style}
                  active={visualStyle === style}
                  compact
                  description={visualStyleDescriptions[style]}
                  onSelect={() => setVisualStyle(style)}
                  title={visualStyleLabels[style]}
                />
              ))}
            </div>
          </div>

          {brandKitSection}
        </>
      ) : (
        <>
          <div className="space-y-3">
            <SectionLabel>Theme</SectionLabel>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {themeOptions.map((option) => (
                <ThemeChooserCard
                  key={option.id}
                  active={option.id === theme}
                  font={font}
                  onSelect={() => setTheme(option.id)}
                  option={option}
                />
              ))}
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <div className="space-y-3">
              <SectionLabel>Typography</SectionLabel>
              <div className="rounded-xl border border-hairline bg-white p-4">
                <Label className="text-sm font-semibold text-ink-950" htmlFor="font-select">
                  서체
                </Label>
                <p className="mt-1 text-[13px] leading-5 text-ink-950/50">
                  미리보기·편집 화면·최종 PPT 본문에 동일하게 적용됩니다.
                </p>
                <div className="mt-3">
                  <Select
                    id="font-select"
                    onValueChange={(value) =>
                      setFont(value as "Pretendard" | "Noto Sans KR" | "IBM Plex Sans KR")
                    }
                    options={fontOptions.map((option) => ({
                      label: option,
                      value: option,
                    }))}
                    value={font}
                  />
                </div>
                <div
                  className={cn("mt-4 rounded-lg p-5", selectedTheme.surfaceClass)}
                  style={{ fontFamily: fontFamilyMap[font] }}
                >
                  <p className={cn("text-[11px] font-semibold uppercase tracking-[0.28em]", selectedTheme.bodyClass)}>
                    {selectedTheme.sampleEyebrow}
                  </p>
                  <h3 className={cn("mt-3 text-xl font-semibold leading-snug", selectedTheme.titleClass)}>
                    {title || selectedTheme.sampleTitle}
                  </h3>
                  <p className={cn("mt-2 text-sm leading-6", selectedTheme.bodyClass)}>{selectedTheme.sampleBody}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {[selectedTheme.name, `${slideCount}장`, toneLabels[tone], font].map((item) => (
                      <span
                        key={item}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-medium",
                          selectedTheme.panelClass,
                          selectedTheme.titleClass,
                        )}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {brandKitSection}
          </div>

          <div className="space-y-3">
            <SectionLabel>Preview</SectionLabel>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {selectedThemeSamples.map((sample) => (
                <div key={sample.id} className="space-y-1.5">
                  <SlidePreview compact font={font} slide={sample} theme={selectedTheme.id} />
                  <p className="eyebrow px-1 text-ink-950/35">{sample.type}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
