import { appendImageQualityFooter } from "@/lib/slide-design-direction";
import type { DeckRenderMode, GeneratedSlide } from "@/types";

interface PolishDeckContext {
  deckTitle: string;
  purpose: string;
  content: string;
  deckRenderMode: DeckRenderMode;
}

const EVIDENCE_SIGNAL =
  /근거|출처|원문|자료|데이터|수치|사례|리스크|가정|확인|evidence|source|citation/i;

function compactSentence(value: string, maxLength: number) {
  const normalized = value.replace(/\s+/g, " ").trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function getEvidenceHint(content: string) {
  if (content.trim()) {
    return "근거: 업로드/입력된 원문 자료 범위에서 확인한 내용만 우선합니다.";
  }

  return "근거: 사용자가 입력한 제목, 목적, 스타일 조건을 기준으로 구성했습니다.";
}

function getRiskHint(content: string) {
  if (content.trim()) {
    return "가정/리스크: 원문에 없는 구체 수치, 기관명, 연도는 발표 전 최신 자료로 확인합니다.";
  }

  return "가정/리스크: 실제 적용 전 조직 상황과 최신 자료로 세부 수치를 보완합니다.";
}

function extractSourceLabels(content: string) {
  const labels = [
    ...content.matchAll(/^\[(업로드 자료|YouTube|웹 페이지|자료|파일|URL):\s*([^\]]+)\]/gm),
  ].map((match) => `${match[1]}: ${match[2].trim()}`);

  return [...new Set(labels)].slice(0, 12);
}

function polishSubtitle(slide: GeneratedSlide, context: PolishDeckContext) {
  const current = slide.subtitle?.trim() ?? "";

  if (slide.type === "title" || slide.type === "section" || current.length >= 18) {
    return current || undefined;
  }

  const firstBullet = slide.bullets.find((bullet) => bullet.trim().length > 0);
  const source = firstBullet || context.purpose || slide.notes || context.deckTitle;

  if (!source.trim()) {
    return current || undefined;
  }

  return compactSentence(source, 96);
}

function polishNotes(slide: GeneratedSlide, context: PolishDeckContext) {
  const current =
    slide.notes.trim() ||
    `${slide.title}의 핵심 메시지를 발표자가 설명합니다.`;
  const additions: string[] = [];
  const refs = slide.sourceRefs?.filter(Boolean) ?? [];

  if (!EVIDENCE_SIGNAL.test(current)) {
    additions.push(getEvidenceHint(context.content));
  }

  if (refs.length > 0 && !refs.some((ref) => current.includes(ref))) {
    additions.push(`출처 힌트: ${refs.slice(0, 3).join(" / ")}`);
  }

  if (!/가정|리스크|검증|확인/i.test(current)) {
    additions.push(getRiskHint(context.content));
  }

  if (additions.length === 0) {
    return current;
  }

  return `${current}\n\n${additions.join("\n")}`;
}

function polishSourceRefs(
  slide: GeneratedSlide,
  context: PolishDeckContext,
  slideIndex: number,
) {
  const refs =
    slide.sourceRefs?.map((ref) => ref.trim()).filter(Boolean).slice(0, 8) ?? [];

  if (refs.length > 0) {
    return refs;
  }

  if (context.content.trim()) {
    const sourceLabels = extractSourceLabels(context.content);

    if (sourceLabels.length > 0) {
      return [sourceLabels[slideIndex % sourceLabels.length]];
    }

    return ["입력 원문 자료"];
  }

  return undefined;
}

function polishImagePrompt(slide: GeneratedSlide, context: PolishDeckContext) {
  if (context.deckRenderMode !== "image-deck") {
    return slide.imagePrompt;
  }

  const prompt = slide.imagePrompt?.trim();

  if (!prompt) {
    return prompt;
  }

  return appendImageQualityFooter(prompt);
}

export function polishGeneratedSlides(
  slides: GeneratedSlide[],
  context: PolishDeckContext,
): GeneratedSlide[] {
  return slides.map((slide, index) => {
    const sourceRefs = polishSourceRefs(slide, context, index);
    const withRefs = { ...slide, sourceRefs };

    return {
      ...withRefs,
      subtitle: polishSubtitle(withRefs, context),
      notes: polishNotes(withRefs, context),
      imagePrompt: polishImagePrompt(withRefs, context),
    };
  });
}
