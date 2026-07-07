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
import { deckTemplates, getTemplatesForRenderMode, imageDeckTemplates } from "@/lib/deck-templates";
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
        <SectionLabel>Presets</SectionLabel>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {activeTemplates.map((template) => {
            const active =
              template.theme === theme &&
              template.tone === tone &&
              template.deckFormat === deckFormat &&
              template.visualStyle === visualStyle &&
              template.deckRenderMode === deckRenderMode;

            return (
              <OptionCard
                key={template.id}
                active={active}
                compact
                description={`${template.description} · ${template.suggestedSlideCount}장`}
                onSelect={() => applyTemplate(template.id)}
                title={template.name}
              />
            );
          })}
        </div>
        <p className="text-[13px] leading-5 text-ink-950/45">
          {isImageDeck
            ? `${deckRenderModeLabels["image-deck"]} — 프리셋은 비주얼 프롬프트와 장수를 세팅합니다. 슬라이드마다 ChatGPT 이미지가 생성됩니다.`
            : "네이티브 텍스트·차트 편집에 맞춘 프리셋입니다."}
        </p>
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

          <div className="space-y-3">
            <SectionLabel>Design Prompt</SectionLabel>
            <div className="rounded-xl border border-hairline bg-white p-4">
              <Label className="text-sm font-semibold text-ink-950" htmlFor="global-design-prompt">
                덱 전체 비주얼 지시
              </Label>
              <p className="mt-1 text-[13px] leading-5 text-ink-950/50">
                모든 슬라이드 이미지 프롬프트에 공통으로 반영됩니다. 색감, 분위기, 텍스트 밀도, 일러스트
                스타일 등을 자유롭게 적어 주세요.
              </p>
              <Textarea
                className="mt-3 min-h-[120px] text-[15px] leading-7"
                id="global-design-prompt"
                onChange={(event) => setStylePrompt(event.target.value)}
                placeholder="예: 네이비·골드 톤, 키노트급 여백, 슬라이드당 헤드라인 1개 + bullet 2~3개, 선명한 한국어 타이포, 3D 일러스트 메타포"
                rows={5}
                value={stylePrompt}
              />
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
