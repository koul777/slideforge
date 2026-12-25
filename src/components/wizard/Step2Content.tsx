"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SectionLabel } from "@/components/wizard/OptionCard";
import { Step3Design } from "@/components/wizard/Step3Design";
import { MAX_SOURCE_CHARS } from "@/lib/ai-request-validation";
import { useSlideStore } from "@/store/useSlideStore";

interface ExtractFileResponse {
  text?: string;
  preview?: string;
  charCount?: number;
  fullCharCount?: number;
  fileType?: string;
  error?: string;
}

interface ImportedSourceFile {
  file: File;
  data: ExtractFileResponse;
  extracted: string;
}

export function Step2Content() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    content,
    inputMode,
    setContent,
    setSourceUrl,
    slideCount,
    sourceUrl,
  } = useSlideStore((state) => ({
    inputMode: state.inputMode,
    slideCount: state.slideCount,
    content: state.content,
    sourceUrl: state.sourceUrl,
    setContent: state.setContent,
    setSourceUrl: state.setSourceUrl,
  }));

  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractPreview, setExtractPreview] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [fileImportMessage, setFileImportMessage] = useState<string | null>(null);
  const [fileImportError, setFileImportError] = useState<string | null>(null);

  const contentLength = content.trim().length;
  const isDirectText = inputMode === "direct-text";
  const isContentOverLimit = content.length > MAX_SOURCE_CHARS;

  /** 읽어 오는 동안 사용자가 더 적었을 수 있으므로, 그때의 최신 글 뒤에 붙인다. */
  const appendContent = (text: string) => {
    const current = useSlideStore.getState().content.trim();
    setContent(current ? `${current}\n\n---\n\n${text}` : text);
  };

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

      appendContent(`${header}${extracted}`);
    } catch (error) {
      setExtractError(error instanceof Error ? error.message : "YouTube 추출 실패");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSourceFiles = async (files: File[]) => {
    if (files.length === 0) {
      return;
    }

    setFileImportMessage(null);
    setFileImportError(null);
    setIsExtracting(true);

    const imported: ImportedSourceFile[] = [];
    const failed: string[] = [];

    // 하나를 못 읽어도 나머지 파일은 넣는다.
    for (const file of files) {
      try {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch("/api/extract-file", { method: "POST", body: formData });
        const data = (await response.json()) as ExtractFileResponse;

        if (!response.ok || !data.text) {
          throw new Error(data.error || "파일에서 글을 찾지 못했습니다.");
        }

        imported.push({ file, data, extracted: data.text.trim() });
      } catch (error) {
        const isNetworkError = error instanceof TypeError || error instanceof SyntaxError;
        failed.push(`${file.name}: ${isNetworkError || !(error instanceof Error) ? "서버에 연결하지 못했습니다." : error.message}`);
      }
    }

    if (imported.length > 0) {
      const totalChars = imported.reduce((sum, item) => sum + (item.data.charCount ?? item.extracted.length), 0);
      const first = imported[0];

      appendContent(
        imported.map(({ file, extracted }) => `[업로드 자료: ${file.name}]\n\n${extracted}`).join("\n\n---\n\n"),
      );
      setExtractPreview(first.data.preview || first.extracted.slice(0, 500));
      setFileImportMessage(
        imported.length === 1
          ? `${first.file.name} · ${first.data.fileType?.toUpperCase() ?? "FILE"} · ${totalChars.toLocaleString("ko-KR")}자 추가`
          : `${imported.length.toLocaleString("ko-KR")}개 자료 · ${totalChars.toLocaleString("ko-KR")}자 추가`,
      );
    }

    const cut = imported
      .filter(({ data }) => data.fullCharCount)
      .map(({ file, data }) =>
        `${file.name}: 글이 길어 전체 ${data.fullCharCount?.toLocaleString("ko-KR")}자 가운데 앞 ${data.charCount?.toLocaleString("ko-KR")}자만 넣었습니다. 뒷부분이 필요하면 파일을 나눠 올려 주세요.`);

    setFileImportError([...(failed.length > 0 ? ["읽지 못한 파일이 있습니다.", ...failed] : []), ...cut].join("\n") || null);
    setIsExtracting(false);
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
          ? `입력한 원문을 ${slideCount}장 슬라이드로 재구성하고, 선택한 출력 방식에 맞춰 편집형 슬라이드 또는 이미지 지시를 만듭니다.`
          : "비워 두면 주제와 목적만으로 초안을 만듭니다."}
      </p>
      {isContentOverLimit ? (
        <p className="text-[13px] leading-5 text-red-600">
          원문은 최대 {MAX_SOURCE_CHARS.toLocaleString("ko-KR")}자까지 생성에 사용할 수 있습니다. 여러 파일을 넣었다면 핵심 자료만 남겨 주세요.
        </p>
      ) : null}
    </div>
  );

  const importSection = (
    <div className="space-y-3">
      <SectionLabel>{isDirectText ? "외부에서 가져오기 (선택)" : "Import"}</SectionLabel>
      <div className="rounded-xl border border-hairline bg-white p-4">
        <p className="text-sm font-semibold text-ink-950">YouTube · 웹 페이지 · 자료 파일</p>
        <p className="mt-1 text-[13px] leading-5 text-ink-950/50">
          {isDirectText
            ? "URL이나 로컬 텍스트 자료에서 본문을 추출해 위 원문 입력란에 이어 붙입니다."
            : "자막, 본문, 회의록 파일을 추출해 입력란에 이어 붙입니다."}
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
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            accept=".txt,.md,.markdown,.csv,.tsv,.json,.srt,.vtt,.docx,.pptx,.xlsx,.pdf,text/*,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf"
            className="hidden"
            multiple
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);

              if (files.length > 0) {
                void handleSourceFiles(files);
              }

              event.target.value = "";
            }}
            ref={fileInputRef}
            type="file"
          />
          <Button disabled={isExtracting} onClick={() => fileInputRef.current?.click()} size="sm" type="button" variant="secondary">
            {isExtracting ? "자료 추출 중..." : "자료 파일 가져오기"}
          </Button>
          <span className="text-xs text-ink-950/45">TXT, Markdown, CSV, JSON, SRT/VTT, PDF, DOCX, PPTX, XLSX 지원</span>
        </div>
        {extractError ? <p className="mt-2 text-sm text-red-600">{extractError}</p> : null}
        {fileImportMessage ? <p className="mt-2 text-sm text-emerald-700">{fileImportMessage}</p> : null}
        {fileImportError ? (
          <p className="mt-2 whitespace-pre-line text-sm text-red-600" role="alert">{fileImportError}</p>
        ) : null}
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
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="grid gap-8 xl:grid-cols-[minmax(0,0.78fr)_minmax(520px,1.22fr)]">
          <div className="space-y-7">
            <div className="space-y-3">
              <SectionLabel>Source Text</SectionLabel>
              <div className="rounded-xl border border-ember-line bg-ember-tint/30 p-4 sm:p-5">
                {sourceTextEditor}
              </div>
            </div>
            {importSection}
          </div>
          <Step3Design />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <div className="grid gap-8 xl:grid-cols-[minmax(0,0.78fr)_minmax(520px,1.22fr)]">
        <div className="space-y-7">
          <div className="space-y-3">
            <SectionLabel>Guidance</SectionLabel>
            {sourceTextEditor}
          </div>
          {importSection}
        </div>
        <Step3Design />
      </div>
    </div>
  );
}
