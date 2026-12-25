"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { exportFormatOptions, exportSlideSizeOptions, type ExportFormat, type ExportSlideSize } from "@/types";

interface ExportModalProps {
  open: boolean;
  fileName: string;
  slideCount: number;
  themeName: string;
  isDownloading: boolean;
  slideSize: ExportSlideSize;
  exportFormat: ExportFormat;
  includeNotes: boolean;
  embedFonts: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onFileNameChange: (value: string) => void;
  onSlideSizeChange: (value: ExportSlideSize) => void;
  onExportFormatChange: (value: ExportFormat) => void;
  onIncludeNotesChange: (value: boolean) => void;
  onEmbedFontsChange: (value: boolean) => void;
}

export function ExportModal({
  open,
  fileName,
  slideCount,
  themeName,
  isDownloading,
  slideSize,
  exportFormat,
  includeNotes,
  embedFonts,
  onClose,
  onConfirm,
  onFileNameChange,
  onSlideSizeChange,
  onExportFormatChange,
  onIncludeNotesChange,
  onEmbedFontsChange,
}: ExportModalProps) {
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDownloading) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDownloading, onClose, open]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <button
        aria-label="다운로드 옵션 닫기"
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm"
        disabled={isDownloading}
        onClick={onClose}
        type="button"
      />

      {/* 창이 낮으면 가운데만 스크롤해 다운로드 단추가 늘 보이게 한다. */}
      <div className="relative z-10 flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-[32px] border border-white/70 bg-white shadow-[0_40px_100px_-48px_rgba(15,23,42,0.5)]">
        <div className="shrink-0 border-b border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,250,252,0.96))] px-6 py-6 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">Export Workspace</p>
              <h3 className="mt-3 text-2xl font-semibold tracking-normal text-slate-950">내보내기 옵션</h3>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">
                PowerPoint 또는 PDF로 현재 편집 상태를 내려받습니다. PPTX는 차트·이미지 편집에, PDF는 공유·인쇄에 적합합니다.
              </p>
            </div>

            <button
              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-slate-900"
              disabled={isDownloading}
              onClick={onClose}
              type="button"
            >
              <svg aria-hidden="true" fill="none" height="18" viewBox="0 0 24 24" width="18">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
              </svg>
            </button>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { label: "슬라이드", value: `${slideCount}장` },
              { label: "테마", value: themeName },
              { label: "노트", value: includeNotes ? "포함" : "제외" },
            ].map((item) => (
              <div key={item.label} className="rounded-[22px] border border-slate-200 bg-white/90 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.label}</p>
                <p className="mt-2 text-sm font-semibold text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid min-h-0 gap-6 overflow-y-auto px-6 py-6 sm:px-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="export-file-name">파일명</Label>
              <Input
                id="export-file-name"
                onChange={(event) => onFileNameChange(event.target.value)}
                placeholder="예: 생성형_AI_트렌드_HRKIM_PPT"
                value={fileName}
              />
              <p className="text-xs leading-5 text-slate-500">
                확장자는 {exportFormat === "pdf" ? "`.pdf`" : "`.pptx`"}가 자동으로 붙습니다.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-format">파일 형식</Label>
              <Select
                id="export-format"
                onValueChange={(value) => onExportFormatChange(value as ExportFormat)}
                options={exportFormatOptions}
                value={exportFormat}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-slide-size">슬라이드 크기</Label>
              <Select
                id="export-slide-size"
                onValueChange={(value) => onSlideSizeChange(value as ExportSlideSize)}
                options={exportSlideSizeOptions}
                value={slideSize}
              />
            </div>

            {exportFormat === "pptx" ? (
              <label className="flex items-start gap-3 rounded-[24px] border border-slate-200 bg-slate-50/80 px-4 py-4 text-sm text-slate-700">
                <input
                  checked={embedFonts}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-950 focus:ring-slate-950/20"
                  onChange={(event) => onEmbedFontsChange(event.target.checked)}
                  type="checkbox"
                />
                <span>
                  폰트 임베딩 시도
                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    `public/fonts`에 OTF가 있으면 PPT에 서체를 포함합니다. 없으면 시스템 폰트 이름만 지정됩니다.
                  </span>
                </span>
              </label>
            ) : null}

            <label className="flex items-start gap-3 rounded-[24px] border border-slate-200 bg-slate-50/80 px-4 py-4 text-sm text-slate-700">
              <input
                checked={includeNotes}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-950 focus:ring-slate-950/20"
                onChange={(event) => onIncludeNotesChange(event.target.checked)}
                type="checkbox"
              />
              <span>
                발표자 노트 포함
                <span className="mt-1 block text-xs leading-5 text-slate-500">
                  {exportFormat === "pdf"
                    ? "발표자 노트와 출처를 각 슬라이드 아래에 적습니다. 청중에게 나눠 줄 파일이면 끄세요."
                    : "편집 화면 하단의 발표자 노트를 PPT 각 슬라이드의 notes 영역에 같이 저장합니다."}
                </span>
              </span>
            </label>
          </div>

          <div className="rounded-[28px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,rgba(148,163,184,0.16),transparent_36%),linear-gradient(180deg,rgba(255,255,255,1),rgba(248,250,252,0.96))] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-slate-400">Preview</p>
            <div className="mt-4 overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-10 rounded-full bg-slate-950" />
                  <span className="text-xs font-medium text-slate-500">HRKIM PPT Export</span>
                </div>
                <p className="mt-4 text-lg font-semibold text-slate-950">{fileName || "HRKIM_Presentation"}</p>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {slideSize === "wide" ? "와이드 16:9" : "표준 4:3"} 비율로 현재 편집한 슬라이드 순서와 내용이 그대로 반영됩니다.
                </p>
              </div>
              <div className="space-y-3 px-5 py-4">
                {["표지", "핵심 메시지", "요약"].map((item, index) => (
                  <div key={item} className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{String(index + 1).padStart(2, "0")}</p>
                    <p className="mt-2 text-sm font-medium text-slate-900">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-200/80 bg-slate-50/70 px-6 py-5 sm:flex-row sm:items-center sm:justify-end sm:px-8">
          <Button disabled={isDownloading} onClick={onClose} variant="ghost">
            취소
          </Button>
          <Button disabled={isDownloading} onClick={onConfirm} size="lg">
            {isDownloading ? (
              <>
                <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                다운로드 준비 중...
              </>
            ) : (
              "다운로드"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
