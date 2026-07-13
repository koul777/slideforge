import { NextResponse } from "next/server";

import {
  hasOversizedRequestBody,
  isBoundedString,
  isOneOf,
  isValidSlideCount,
  MAX_SOURCE_CHARS,
} from "@/lib/ai-request-validation";
import { generateStructuredText, publicCliAiError } from "@/lib/cli-ai";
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

function isValidBody(body: unknown): body is GenerateOutlineWithProvider {
  if (!body || typeof body !== "object") {
    return false;
  }

  const candidate = body as Record<string, unknown>;

  return (
    isOneOf(candidate.inputMode, ["ai-generate", "direct-text"] as const) &&
    isBoundedString(candidate.title, 300, 1) &&
    isBoundedString(candidate.purpose, 4000) &&
    isOneOf(candidate.tone, ["business", "casual", "academic", "minimal"] as const) &&
    isValidSlideCount(candidate.slideCount) &&
    isBoundedString(candidate.content, MAX_SOURCE_CHARS) &&
    (candidate.deckFormat === undefined ||
      isOneOf(candidate.deckFormat, ["presenter", "detailed"] as const)) &&
    (candidate.visualStyle === undefined ||
      isOneOf(
        candidate.visualStyle,
        ["professional", "creative", "bold-playful", "minimal"] as const,
      )) &&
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
  const isAIMode = body.inputMode === "ai-generate";

  const instructions = `너는 프레젠테이션 구조를 설계하는 시니어 컨설턴트다.
슬라이드를 아직 만들지 말고, ${body.slideCount}장 분량의 아웃라인만 JSON으로 제시한다.

규칙:
- 각 슬라이드 title은 액션 타이틀(결론형 문장)
- summary는 해당 슬라이드에 담을 핵심 **3~5문장** (bullet 6개 이상 분량의 정보를 요약)
- deckFormat이 presenter면 image_content·비주얼 슬라이드 비중을 높여라
- deckFormat이 detailed면 content·chart·kpi 비중을 높여라
- visualStyle이 creative면 image_content를 더 많이 배치
- 첫 장 title, 마지막 summary 필수`;

  const userPrompt = [
    `제목: ${body.title}`,
    `목적/청중: ${body.purpose || "(없음)"}`,
    `톤: ${body.tone}`,
    `덱 포맷: ${deckFormat}`,
    `비주얼 스타일: ${visualStyle}`,
    `슬라이드 수: ${body.slideCount}`,
    body.stylePrompt?.trim() ? `스타일 지시: ${body.stylePrompt.trim()}` : "",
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
    const outline = (generated.data.outline ?? []).slice(0, body.slideCount);

    return NextResponse.json({
      outline,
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
