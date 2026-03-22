"use client";

import { SlidePreview } from "@/components/preview/SlidePreview";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useSlideStore } from "@/store/useSlideStore";
import {
  fontFamilyMap,
  fontOptions,
  themeOptions,
  toneLabels,
  type FontOption,
  type GeneratedSlide,
  type ThemeOption,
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
        "rounded-[30px] border p-3 text-left transition-all",
        active
          ? "border-slate-950 bg-slate-50 shadow-soft"
          : "border-slate-200 bg-white hover:-translate-y-1 hover:border-slate-300",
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

      <div className="mt-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-950">{option.name}</p>
          <p className="mt-2 text-xs leading-5 text-slate-500">{option.description}</p>
        </div>
        {active ? (
          <span className="rounded-full bg-slate-950 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white">
            Selected
          </span>
        ) : null}
      </div>
    </button>
  );
}

export function Step3Design() {
  const { font, setFont, setTheme, slideCount, theme, title, tone } = useSlideStore((state) => ({
    title: state.title,
    tone: state.tone,
    slideCount: state.slideCount,
    theme: state.theme,
    font: state.font,
    setTheme: state.setTheme,
    setFont: state.setFont,
  }));

  const selectedTheme = themeOptions.find((item) => item.id === theme) ?? themeOptions[0];
  const selectedThemeSamples = buildThemeSampleSlides(selectedTheme);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.92fr)]">
        <Card className="border-slate-200/80 bg-white/95">
          <CardHeader>
            <CardTitle>테마 선택</CardTitle>
            <CardDescription>
              편집 화면과 최종 PPT에 그대로 반영될 테마입니다. 지금은 디자인 비교에만 집중할 수 있도록 결과 편집 화면과 분리했습니다.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-2">
            {themeOptions.map((option) => (
              <ThemeChooserCard
                key={option.id}
                active={option.id === theme}
                font={font}
                onSelect={() => setTheme(option.id)}
                option={option}
              />
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-slate-200/80 bg-white/95">
            <CardHeader>
              <CardTitle>폰트 선택</CardTitle>
              <CardDescription>
                선택한 폰트는 샘플 미리보기, 생성 결과 편집 화면, 최종 PPT 본문에 동일하게 적용됩니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="font-select">서체</Label>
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
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-slate-200/80 bg-white/95">
            <CardHeader>
              <CardTitle>선택한 디자인 요약</CardTitle>
              <CardDescription>
                현재 발표 설정이 이 테마에서 어떤 인상으로 보이는지 빠르게 확인할 수 있습니다.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className={cn("rounded-[30px] p-6", selectedTheme.surfaceClass)} style={{ fontFamily: fontFamilyMap[font] }}>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className={cn("text-[11px] font-semibold uppercase tracking-[0.28em]", selectedTheme.bodyClass)}>
                      {selectedTheme.sampleEyebrow}
                    </p>
                    <div className={cn("mt-3 h-2.5 w-14 rounded-full", selectedTheme.accentClass)} />
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium",
                      selectedTheme.panelClass,
                      selectedTheme.titleClass,
                    )}
                  >
                    {toneLabels[tone]}
                  </span>
                </div>

                <h3 className={cn("mt-8 text-2xl font-semibold leading-tight", selectedTheme.titleClass)}>
                  {title || selectedTheme.sampleTitle}
                </h3>
                <p className={cn("mt-3 text-sm leading-6", selectedTheme.bodyClass)}>{selectedTheme.sampleBody}</p>

                <div className="mt-7 flex flex-wrap gap-2.5">
                  {[selectedTheme.name, `${slideCount}장`, font].map((item) => (
                    <span
                      key={item}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-xs font-medium",
                        selectedTheme.panelClass,
                        selectedTheme.titleClass,
                      )}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="border-slate-200/80 bg-white/95">
        <CardHeader>
          <CardTitle>샘플 슬라이드 미리보기</CardTitle>
          <CardDescription>
            선택한 <span className="font-semibold text-slate-700">{selectedTheme.name}</span> 테마로 보이게 될 화면 예시입니다. 다음 단계에서는 실제 생성된 슬라이드를 편집합니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 xl:grid-cols-2">
            {selectedThemeSamples.map((sample) => (
              <div key={sample.id} className="space-y-3">
                <SlidePreview compact font={font} slide={sample} theme={selectedTheme.id} />
                <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">{sample.type}</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{sample.title}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
