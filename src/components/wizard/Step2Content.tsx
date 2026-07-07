"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { OptionCard, SectionLabel } from "@/components/wizard/OptionCard";
import { useSlideStore } from "@/store/useSlideStore";
import { visualStyleDescriptions, visualStyleLabels, type VisualStyle } from "@/types";

export function Step2Content() {
  const {
    content,
    inputMode,
    setContent,
    setSourceUrl,
    setStylePrompt,
    slideCount,
    sourceUrl,
    stylePrompt,
    visualStyle,
    setVisualStyle,
  } = useSlideStore((state) => ({
    inputMode: state.inputMode,
    slideCount: state.slideCount,
    content: state.content,
    sourceUrl: state.sourceUrl,
    stylePrompt: state.stylePrompt,
    visualStyle: state.visualStyle,
    setContent: state.setContent,
    setSourceUrl: state.setSourceUrl,
    setStylePrompt: state.setStylePrompt,
    setVisualStyle: state.setVisualStyle,
  }));

  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractPreview, setExtractPreview] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);

  const contentLength = content.trim().length;
  const isDirectText = inputMode === "direct-text";

  const handleExtractYouTube = async () => {
    const url = sourceUrl.trim();

    if (!url) {
      setExtractError("YouTube URL을 입력해 주세요.");
      return;
    }

    try {
      setExtractError(null);
      setExtractPreview(null);
      setIsExtracting(true);

      const response = await fetch("/api/extract-source", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const data = (await response.json()) as {
        text?: string;
        preview?: string;
        charCount?: number;
        sourceType?: "youtube" | "web";
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || "자막 추출에 실패했습니다.");
      }

      const extracted = data.text?.trim() || "";

      if (!extracted) {
        throw new Error("추출된 텍스트가 없습니다.");
      }

      setExtractPreview(data.preview || extracted.slice(0, 500));

      const sourceLabel = data.sourceType === "web" ? "웹 페이지" : "YouTube";
      const header = `[${sourceLabel}: ${url}]\n\n`;
      const nextContent = content.trim()
        ? `${content.trim()}\n\n---\n\n${header}${extracted}`
        : `${header}${extracted}`;

      setContent(nextContent);
    } catch (error) {
      setExtractError(error instanceof Error ? error.message : "YouTube 추출 실패");
    } finally {
      setIsExtracting(false);
    }
  };

  const sourceTextEditor = (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <Label className="text-sm font-semibold text-ink-950" htmlFor="presentation-content">
          {isDirectText ? (
            <>
              발표 원문 / 자료 / 초안 <span className="text-ember">(필수)</span>
            </>
          ) : (
            <>
              키워드·반드시 넣을 내용 <span className="font-normal text-ink-950/40">(선택)</span>
            </>
          )}
        </Label>
        <span className="text-xs tabular-nums text-ink-950/40">
          {contentLength.toLocaleString("ko-KR")}자
        </span>
      </div>
      <Textarea
        autoFocus={isDirectText}
        className={
          isDirectText
            ? "min-h-[320px] border-ember-line bg-white text-[15px] leading-7 focus-visible:ring-ember lg:min-h-[420px]"
            : "min-h-[200px] text-[15px] leading-7 lg:min-h-[240px]"
        }
        id="presentation-content"
        onChange={(event) => setContent(event.target.value)}
        placeholder={
          isDirectText
            ? "보고서, 강의록, 기사, 메모를 그대로 붙여 넣으세요.\n\n[서론]\n...\n\n[본론]\n...\n\n[결론]\n..."
            : "예: 공공기관 인사담당자 관점, 생성형 AI 도입 배경, 현업 적용 사례, 변화관리 포인트"
        }
        rows={isDirectText ? 16 : 9}
        value={content}
      />
      <p className="text-[13px] leading-5 text-ink-950/45">
        {isDirectText
          ? `입력한 원문을 ${slideCount}장 슬라이드로 재구성한 뒤, 장별 ChatGPT 이미지 프롬프트를 만듭니다.`
          : "비워 두면 주제와 목적만으로 초안을 만듭니다."}
      </p>
    </div>
  );

  const stylePromptEditor = (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label className="text-sm font-semibold text-ink-950">비주얼 스타일</Label>
        <div className="grid grid-cols-2 gap-2">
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
      <div className="space-y-2">
        <Label className="text-sm font-semibold text-ink-950" htmlFor="image-style-prompt">
          이미지 생성 지시 <span className="font-normal text-ink-950/40">(선택)</span>
        </Label>
        <Textarea
          className="min-h-[96px] text-[15px] leading-7"
          id="image-style-prompt"
          onChange={(event) => setStylePrompt(event.target.value)}
          placeholder="예: Primary #0B1426, Accent #C9A227, Pretendard, flat vector medium, clean editorial mood, frosted card layout, 클립아트·스톡사진·보라그라데이션 금지"
          rows={3}
          value={stylePrompt}
        />
        <p className="text-[13px] leading-5 text-ink-950/45">
          hex 색상, 폰트, 이미지 medium(플랫벡터/수채화 등), 무드를 구체적으로 적을수록 ChatGPT 기본 템플릿 느낌을 피할 수 있습니다.
        </p>
      </div>
    </div>
  );

  const importSection = (
    <div className="space-y-3">
      <SectionLabel>{isDirectText ? "외부에서 가져오기 (선택)" : "Import"}</SectionLabel>
      <div className="rounded-xl border border-hairline bg-white p-4">
        <p className="text-sm font-semibold text-ink-950">YouTube · 웹 페이지</p>
        <p className="mt-1 text-[13px] leading-5 text-ink-950/50">
          {isDirectText
            ? "URL에서 본문을 추출해 위 원문 입력란에 이어 붙입니다."
            : "자막이나 본문을 추출해 입력란에 이어 붙입니다."}
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input
            className="flex-1"
            id="source-url"
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder="https://www.youtube.com/watch?v=... 또는 기사 URL"
            value={sourceUrl}
          />
          <Button disabled={isExtracting} onClick={handleExtractYouTube} type="button" variant="secondary">
            {isExtracting ? "추출 중..." : "본문 가져오기"}
          </Button>
        </div>
        {extractError ? <p className="mt-2 text-sm text-red-600">{extractError}</p> : null}
        {extractPreview ? (
          <div className="mt-3 rounded-lg bg-paper-soft p-3">
            <p className="eyebrow text-ink-950/35">Preview</p>
            <p className="mt-2 text-sm leading-6 text-ink-950/60">{extractPreview}</p>
          </div>
        ) : null}
      </div>
    </div>
  );

  if (isDirectText) {
    return (
      <div className="mx-auto max-w-3xl space-y-7">
        <div className="space-y-3">
          <SectionLabel>Source Text</SectionLabel>
          <div className="rounded-xl border border-ember-line bg-ember-tint/30 p-4 sm:p-5">
            {sourceTextEditor}
          </div>
        </div>
        <div className="space-y-3">
          <SectionLabel>Visual Prompt</SectionLabel>
          {stylePromptEditor}
        </div>
        {importSection}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <div className="space-y-3">
        <SectionLabel>Guidance</SectionLabel>
        {stylePromptEditor}
        {sourceTextEditor}
      </div>
      {importSection}
    </div>
  );
}
