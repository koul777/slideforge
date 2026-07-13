"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { buildProjectFile, downloadProjectJson, parseProjectFile } from "@/lib/project-file";
import { useSlideStore } from "@/store/useSlideStore";

interface ProjectFileControlsProps {
  title: string;
}

export function ProjectFileControls({ title }: ProjectFileControlsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [includeImages, setIncludeImages] = useState(false);

  const store = useSlideStore();

  const handleSave = () => {
    const project = buildProjectFile(
      {
        currentStep: store.currentStep,
        aiProvider: store.aiProvider,
        inputMode: store.inputMode,
        title: store.title,
        purpose: store.purpose,
        tone: store.tone,
        slideCount: store.slideCount,
        content: store.content,
        sourceUrl: store.sourceUrl,
        theme: store.theme,
        font: store.font,
        brandPresetId: store.brandPresetId,
        deckFormat: store.deckFormat,
        visualStyle: store.visualStyle,
        generationMode: store.generationMode,
        deckRenderMode: store.deckRenderMode,
        stylePrompt: store.stylePrompt,
        outline: store.outline,
        outlineApproved: store.outlineApproved,
        slides: store.slides,
        selectedSlideIndex: store.selectedSlideIndex,
        isGenerating: false,
      },
      { includeImages },
    );

    downloadProjectJson(project, title || "SlideForge");
    setMessage(includeImages ? "프로젝트 저장 완료 (이미지 포함)" : "프로젝트 저장 완료");
  };

  const handleLoadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const project = parseProjectFile(JSON.parse(text));
      store.importProject(project.data);
      setMessage(`불러오기 완료 · ${project.data.slides.length}장`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "불러오기 실패");
    } finally {
      event.target.value = "";
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
        <input
          checked={includeImages}
          className="h-3.5 w-3.5 rounded border-slate-300"
          onChange={(event) => setIncludeImages(event.target.checked)}
          type="checkbox"
        />
        이미지 포함 저장
      </label>
      <Button onClick={handleSave} size="sm" variant="ghost">
        프로젝트 저장
      </Button>
      <Button onClick={handleLoadClick} size="sm" variant="ghost">
        불러오기
      </Button>
      <input
        accept=".json,application/json"
        className="hidden"
        onChange={handleFileChange}
        ref={fileInputRef}
        type="file"
      />
      {message ? <span className="text-xs text-slate-500">{message}</span> : null}
    </div>
  );
}
