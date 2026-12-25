"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { buildProjectFile, downloadProjectJson, parseProjectFile } from "@/lib/project-file";
import { clearAllSlideImages } from "@/lib/slide-image-store";
import { useSlideStore } from "@/store/useSlideStore";

interface ProjectFileControlsProps {
  title: string;
}

export function ProjectFileControls({ title }: ProjectFileControlsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [includeImages, setIncludeImages] = useState(false);

  const store = useSlideStore();
  const hasProjectData =
    store.title.trim().length > 0 ||
    store.purpose.trim().length > 0 ||
    store.content.trim().length > 0 ||
    store.stylePrompt.trim().length > 0 ||
    store.outline.length > 0 ||
    store.slides.length > 0;

  const handleNewProject = () => {
    if (
      hasProjectData &&
      !window.confirm("현재 작업을 새 PPT로 바꿀까요? 저장하지 않은 내용은 사라집니다.")
    ) {
      return;
    }

    store.reset();
    void clearAllSlideImages();
    setIncludeImages(false);
    setMessage("새 PPT를 시작했습니다.");
  };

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
    setMessage(
      includeImages
        ? "프로젝트 저장 완료 (이미지 포함)"
        : store.slides.some((slide) => slide.imageData)
          ? "프로젝트 저장 완료 (이미지는 빠졌습니다. 함께 저장하려면 '이미지 포함 저장'을 켜세요)"
          : "프로젝트 저장 완료",
    );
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
      const project = parseProjectFile(await file.text());

      if (
        hasProjectData &&
        !window.confirm("현재 작업을 불러온 파일로 바꿀까요? 저장하지 않은 내용은 사라집니다.")
      ) {
        return;
      }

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
      <Button disabled={store.isGenerating} onClick={handleNewProject} size="sm" variant="secondary">
        새 PPT
      </Button>
      <Button disabled={store.isGenerating} onClick={handleSave} size="sm" variant="ghost">
        프로젝트 저장
      </Button>
      <Button disabled={store.isGenerating} onClick={handleLoadClick} size="sm" variant="ghost">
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
