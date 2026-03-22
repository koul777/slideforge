"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import type { ExportPptxRequest, ExportSlideSize, FontOption, GeneratedSlide, ThemeId } from "@/types";
import { themeOptions } from "@/types";

import { ExportModal } from "./ExportModal";

interface DownloadButtonProps {
  slides: GeneratedSlide[];
  theme: ThemeId;
  font: FontOption;
  title: string;
}

interface ToastState {
  type: "success" | "error";
  message: string;
}

function sanitizeBaseName(input: string) {
  const sanitized = input
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\.+$/g, "")
    .trim();

  return sanitized || "HRKIM_Presentation";
}

function getDefaultBaseName(title: string) {
  return `${sanitizeBaseName(title)}_HRKIM_PPT`;
}

function ensurePptxExtension(fileName: string) {
  const base = sanitizeBaseName(fileName);
  return base.toLowerCase().endsWith(".pptx") ? base : `${base}.pptx`;
}

export function DownloadButton({ slides, theme, font, title }: DownloadButtonProps) {
  const themeName = themeOptions.find((option) => option.id === theme)?.name ?? theme;
  const defaultBaseName = useMemo(() => getDefaultBaseName(title || "HRKIM_Presentation"), [title]);

  const [isOpen, setIsOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [fileName, setFileName] = useState(defaultBaseName);
  const [slideSize, setSlideSize] = useState<ExportSlideSize>("wide");
  const [includeNotes, setIncludeNotes] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setFileName(defaultBaseName);
    }
  }, [defaultBaseName, isOpen]);

  useEffect(() => {
    if (!toast) {
      return undefined;
    }

    const timeout = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const handleOpen = () => {
    setFileName(defaultBaseName);
    setIsOpen(true);
  };

  const handleDownload = async () => {
    const nextFileName = ensurePptxExtension(fileName || defaultBaseName);
    const payload: ExportPptxRequest = {
      slides,
      theme,
      font,
      title,
      fileName: nextFileName,
      slideSize,
      includeNotes,
    };

    try {
      setIsDownloading(true);
      setToast(null);

      const response = await fetch("/api/export-pptx", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const contentType = response.headers.get("content-type") || "";
        let errorMessage = "PPT 다운로드에 실패했습니다.";

        if (contentType.includes("application/json")) {
          const data = (await response.json()) as { error?: string };
          errorMessage = data.error || errorMessage;
        } else {
          const text = await response.text();
          if (text.trim()) {
            errorMessage = text;
          }
        }

        throw new Error(errorMessage);
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = nextFileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      setIsOpen(false);
      setToast({
        type: "success",
        message: "PPT를 다운로드했습니다.",
      });
    } catch (error) {
      const isNetworkError = error instanceof TypeError;
      const message =
        error instanceof Error ? error.message : "PPT 다운로드 중 알 수 없는 오류가 발생했습니다.";

      setToast({
        type: "error",
        message: isNetworkError ? "네트워크 오류로 다운로드에 실패했습니다." : message,
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <Button disabled={slides.length === 0 || isDownloading} onClick={handleOpen} variant="secondary">
        {isDownloading ? (
          <>
            <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-slate-400/35 border-t-slate-900" />
            다운로드 준비 중...
          </>
        ) : (
          "PPT 다운로드"
        )}
      </Button>

      <ExportModal
        fileName={fileName}
        includeNotes={includeNotes}
        isDownloading={isDownloading}
        onClose={() => setIsOpen(false)}
        onConfirm={handleDownload}
        onFileNameChange={setFileName}
        onIncludeNotesChange={setIncludeNotes}
        onSlideSizeChange={setSlideSize}
        open={isOpen}
        slideCount={slides.length}
        slideSize={slideSize}
        themeName={themeName}
      />

      {toast ? (
        <div className="fixed bottom-5 right-5 z-[60] max-w-sm rounded-[22px] border border-slate-200 bg-white px-4 py-3 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.4)]">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 h-2.5 w-2.5 rounded-full ${
                toast.type === "success" ? "bg-emerald-500" : "bg-rose-500"
              }`}
            />
            <p className="text-sm leading-6 text-slate-700">{toast.message}</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
