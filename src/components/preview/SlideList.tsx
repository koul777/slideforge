"use client";

import {
  DndContext,
  PointerSensor,
  closestCenter,
  type DragEndEvent,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { cn } from "@/lib/utils";
import type { FontOption, GeneratedSlide, ThemeId } from "@/types";

import { SlidePreview } from "./SlidePreview";

interface SlideListProps {
  slides: GeneratedSlide[];
  selectedSlideIndex: number;
  theme: ThemeId;
  font: FontOption;
  /** 이미지 덱 생성 중 — 이미지가 아직 없는 슬라이드에 생성 중 표시 */
  imagePending?: boolean;
  /** AI 이미지 덱 모드 — 썸네일을 이미지 그대로 표시 (텍스트 오버레이 없음) */
  imageDeckMode?: boolean;
  onSelectSlide: (index: number) => void;
  onDeleteSlide: (slideId: string) => void;
  onReorderSlides: (activeId: string, overId: string) => void;
}

interface SortableSlideItemProps {
  slide: GeneratedSlide;
  index: number;
  isSelected: boolean;
  theme: ThemeId;
  font: FontOption;
  imagePending: boolean;
  imageDeckMode: boolean;
  onSelectSlide: (index: number) => void;
  onDeleteSlide: (slideId: string) => void;
}

function SortableSlideItem({
  slide,
  index,
  isSelected,
  theme,
  font,
  imagePending,
  imageDeckMode,
  onSelectSlide,
  onDeleteSlide,
}: SortableSlideItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: slide.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
    >
      <div
        className={cn(
          "rounded-xl border p-3 transition",
          isSelected
            ? "border-ember bg-ember-tint shadow-[0_0_0_1px_#F4581C]"
            : "border-hairline bg-white hover:border-ink-950/25",
          isDragging ? "opacity-70" : "opacity-100",
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => onSelectSlide(index)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelectSlide(index);
              }
            }}
            role="button"
            tabIndex={0}
          >
            <div className="flex flex-wrap items-center gap-2">
              <p className="eyebrow text-ink-950/35">
                {String(slide.slideNumber).padStart(2, "0")}
              </p>
              <div className="flex flex-wrap items-center gap-1">
                {imagePending && !slide.imageData ? (
                  <span className="flex items-center gap-1.5 rounded-full bg-ember-tint px-2 py-0.5 text-[10px] font-semibold text-ember">
                    <span className="h-2 w-2 animate-spin rounded-full border border-ember/30 border-t-ember" />
                    생성 중
                  </span>
                ) : null}
                {(slide.imageData || slide.imagePrompt) && (
                  <span
                    className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                    title="이미지"
                  >
                    IMG
                  </span>
                )}
                {slide.textOverlayMode ? (
                  <span
                    className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700"
                    title="텍스트 편집 모드"
                  >
                    TXT
                  </span>
                ) : null}
                {slide.type === "chart" && (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    CHART
                  </span>
                )}
                {slide.type === "kpi" && (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    KPI
                  </span>
                )}
              </div>
            </div>
            <p className="mt-1 truncate text-sm font-semibold text-slate-950">{slide.title}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-slate-900"
              title="드래그하여 순서 변경"
              type="button"
              {...attributes}
              {...listeners}
            >
              <svg aria-hidden="true" fill="none" height="15" viewBox="0 0 24 24" width="15">
                <path d="M8 6h.01M8 12h.01M8 18h.01M16 6h.01M16 12h.01M16 18h.01" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
              </svg>
            </button>
            <button
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-rose-300 hover:text-rose-600"
              onClick={() => onDeleteSlide(slide.id)}
              title="슬라이드 삭제"
              type="button"
            >
              <svg aria-hidden="true" fill="none" height="15" viewBox="0 0 24 24" width="15">
                <path d="M4 7h16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                <path d="M9.5 11v6" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                <path d="M14.5 11v6" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                <path d="M7 7l.7 11.2a2 2 0 0 0 2 1.8h4.6a2 2 0 0 0 2-1.8L17 7" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
                <path d="M9 7V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8V7" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
              </svg>
            </button>
          </div>
        </div>

        <div
          className="cursor-pointer"
          onClick={() => onSelectSlide(index)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelectSlide(index);
            }
          }}
          role="button"
          tabIndex={0}
        >
          <SlidePreview
            compact
            font={font}
            imageDeckMode={imageDeckMode && !slide.textOverlayMode}
            imagePending={imagePending}
            slide={slide}
            theme={theme}
          />
        </div>
      </div>
    </div>
  );
}

export function SlideList({
  slides,
  selectedSlideIndex,
  theme,
  font,
  imagePending = false,
  imageDeckMode = false,
  onSelectSlide,
  onDeleteSlide,
  onReorderSlides,
}: SlideListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    onReorderSlides(String(active.id), String(over.id));
  };

  return (
    <div className="rounded-2xl border border-hairline bg-white p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow text-ink-950/35">Slides</p>
          <p className="mt-1 text-sm text-ink-950/50">드래그로 순서 변경, 클릭으로 선택</p>
        </div>
        <span className="rounded-lg bg-paper-soft px-3 py-1 text-xs font-semibold tabular-nums text-ink-950/55">
          {slides.length}장
        </span>
      </div>

      <div className="max-h-[960px] overflow-y-auto pr-1">
        <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd} sensors={sensors}>
          <SortableContext items={slides.map((slide) => slide.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {slides.map((slide, index) => (
                <SortableSlideItem
                  key={slide.id}
                  font={font}
                  imageDeckMode={imageDeckMode}
                  imagePending={imagePending}
                  index={index}
                  isSelected={index === selectedSlideIndex}
                  onDeleteSlide={onDeleteSlide}
                  onSelectSlide={onSelectSlide}
                  slide={slide}
                  theme={theme}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}
