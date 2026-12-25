import { NextResponse } from "next/server";

import {
  hasOversizedRequestBody,
  isBoundedString,
  isOneOf,
  isValidSlideCount,
  MAX_SOURCE_CHARS,
  SLIDE_TYPES,
} from "@/lib/ai-request-validation";
import { CliAiError, generateStructuredText, publicCliAiError } from "@/lib/cli-ai";
import { validateLocalAuthRequest } from "@/lib/local-auth-security";
import type { GenerateOutlineRequest, OutlineSlide } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OUTLINE_SCHEMA = {
  name: "slide_outline",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      outline: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            slideNumber: { type: "integer" },
            type: {
              type: "string",
              enum: [
                "title",
                "content",
                "section",
                "comparison",
                "summary",
                "image_content",
                "chart",
                "kpi",
              ],
            },
            title: { type: "string" },
            summary: { type: "string" },
          },
          required: ["slideNumber", "type", "title", "summary"],
        },
      },
    },
    required: ["outline"],
  },
} as const;

type GenerateOutlineWithProvider = GenerateOutlineRequest & { aiProvider?: unknown };

/** 받은 줄만 정리한다. 모자란 줄을 지어내지 않고, 모자란다는 사실은 notice로 알린다. */
function normalizeOutlineSlides(outline: unknown, deckTitle: string): OutlineSlide[] {
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const rows = (Array.isArray(outline) ? outline : [])
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .filter((item) => text(item.title) || text(item.summary))
    .slice(0, 30);

  return rows.map((item, index) => {
    const summary = text(item.summary);
    const title = text(item.title) || (index === 0 ? deckTitle : summary.split(/(?<=[.!?])\s/)[0]).slice(0, 80);

    return {
      slideNumber: index + 1,
      type:
        index === 0
          ? "title"
          : index === rows.length - 1
            ? "summary"
            : isOneOf(item.type, SLIDE_TYPES)
              ? item.type
              : "content",
      title,
      summary: summary || title,
    };
  });
}

function isValidBody(body: unknown): body is GenerateOutlineWithProvider {
  if (!body || typeof body !== "object") {
    return false;
  }

  const candidate = body as Record<string, unknown>;

  return (
    (candidate.aiProvider === undefined ||
      isOneOf(candidate.aiProvider, ["codex", "claude-code"] as const)) &&
    isOneOf(candidate.inputMode, ["ai-generate", "direct-text"] as const) &&
    isBoundedString(candidate.title, 300, 1) &&
    isBoundedString(candidate.purpose, 4000) &&
    isOneOf(candidate.tone, ["business", "casual", "academic", "minimal"] as const) &&
    isValidSlideCount(candidate.slideCount) &&
    isBoundedString(candidate.content, MAX_SOURCE_CHARS) &&
    (candidate.theme === undefined ||
      isOneOf(
        candidate.theme,
        [
          "modern-dark",
          "clean-white",
          "gradient-blue",
          "nature-green",
          "corporate-navy",
          "creative-coral",
        ] as const,
      )) &&
    (candidate.font === undefined ||
      isOneOf(candidate.font, ["Pretendard", "Noto Sans KR", "IBM Plex Sans KR"] as const)) &&
    (candidate.deckFormat === undefined ||
      isOneOf(candidate.deckFormat, ["presenter", "detailed"] as const)) &&
    (candidate.visualStyle === undefined ||
      isOneOf(
        candidate.visualStyle,
        ["professional", "creative", "bold-playful", "minimal"] as const,
      )) &&
    (candidate.deckRenderMode === undefined ||
      isOneOf(candidate.deckRenderMode, ["editable", "image-deck"] as const)) &&
    (candidate.stylePrompt === undefined || isBoundedString(candidate.stylePrompt, 10_000))
  );
}

export async function POST(request: Request) {
  const localOnlyRejection = validateLocalAuthRequest(request);

  if (localOnlyRejection) {
    return NextResponse.json({ error: localOnlyRejection }, { status: 403 });
  }

  if (hasOversizedRequestBody(request)) {
    return NextResponse.json({ error: "요청 본문이 너무 큽니다." }, { status: 413 });
  }

  let body: GenerateOutlineWithProvider;

  try {
    const json = await request.json();

    if (!isValidBody(json)) {
      return NextResponse.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
    }

    body = json;
  } catch {
    return NextResponse.json({ error: "JSON 요청을 읽지 못했습니다." }, { status: 400 });
  }

  const deckFormat = body.deckFormat ?? "presenter";
  const visualStyle = body.visualStyle ?? "professional";
  const deckRenderMode = body.deckRenderMode ?? "editable";
  const isAIMode = body.inputMode === "ai-generate";

  const instructions = `너는 프레젠테이션 구조를 설계하는 시니어 콘텐츠 디렉터다.
아직 슬라이드를 만들지 말고, ${body.slideCount}장 분량의 outline만 JSON으로 제시한다.

규칙:
- 전체 덱은 피라미드 구조: 결론/문제의식 -> 3~5개 근거 -> 실행/요약.
- 각 슬라이드 title은 라벨이 아니라 결론형 액션 타이틀이어야 한다. "개요", "배경", "문제점" 같은 제목은 금지.
- summary는 해당 슬라이드가 담을 주장, 원문 근거, 데이터 여부, 리스크를 3~5문장으로 요약한다.
- 같은 메시지를 반복하지 말고, 각 장이 다음 장을 준비해야 한다.
- 선택한 디자인 시스템을 고려해 슬라이드 타입을 배치한다. 데이터형 디자인은 chart/kpi를, 컨설팅형 디자인은 comparison/section을, 워크숍형 디자인은 단계형 content를 더 쓴다.
- presenter면 image_content, comparison, kpi를 섞어 발표 흐름을 만든다.
- detailed면 content, chart, kpi 비중을 높이고 근거 설명을 충분히 둔다.
- image-deck이면 title, section, image_content, comparison을 적극적으로 섞고 이미지 한 장에 들어갈 메시지 단위를 명확히 나눈다.
- editable이면 content, chart, kpi, comparison을 우선해 PowerPoint에서 직접 편집 가능한 구조를 만든다.
- 원문이나 URL 자료가 있으면 그 근거를 우선하고, 모르는 통계/기관명/연도는 만들지 않는다.
- 첫 장은 title, 마지막 장은 summary가 필수다.`;

  const userPrompt = [
    `제목: ${body.title}`,
    `목적/청중: ${body.purpose || "(없음)"}`,
    `톤: ${body.tone}`,
    `덱 포맷: ${deckFormat}`,
    `비주얼 스타일: ${visualStyle}`,
    `출력 방식: ${deckRenderMode}`,
    `선택 테마: ${body.theme ?? "(아직 선택 없음)"}`,
    `선택 폰트: ${body.font ?? "(기본)"}`,
    `슬라이드 수: ${body.slideCount}`,
    body.stylePrompt?.trim()
      ? `선택 디자인 시스템/스타일 지시:\n${body.stylePrompt.trim()}`
      : "",
    "",
    isAIMode ? "추가 가이드:" : "원문:",
    body.content.trim() || (isAIMode ? "(없음)" : "(없음)"),
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const generated = await generateStructuredText<{ outline?: OutlineSlide[] }>({
      provider: body.aiProvider,
      instructions,
      input: userPrompt,
      schema: OUTLINE_SCHEMA,
      timeoutMs: 180_000,
      maxOutputBytes: 512 * 1024,
    });
    const outline = normalizeOutlineSlides(generated.data.outline, body.title);

    if (outline.length < 2) {
      throw new CliAiError(
        "invalid_output",
        "AI가 아웃라인을 보내지 않았습니다. 입력한 내용은 그대로 있으니 다시 생성해 주세요.",
        502,
      );
    }

    const notice =
      outline.length === body.slideCount
        ? undefined
        : `요청은 ${body.slideCount}장인데 ${outline.length}장 분량을 받았습니다. 승인하면 이 ${outline.length}장으로 만듭니다.`;

    return NextResponse.json({
      outline,
      ...(notice ? { notice } : {}),
      model: generated.model,
      provider: generated.provider,
    });
  } catch (error) {
    const publicError = publicCliAiError(error);
    return NextResponse.json(
      { error: publicError.error, code: publicError.code },
      { status: publicError.status },
    );
  }
}
