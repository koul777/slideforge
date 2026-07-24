import { NextResponse } from "next/server";

import {
  hasOversizedRequestBody,
  isBoundedString,
  isOneOf,
  isRecord,
  isSafeSlideInput,
  MAX_SOURCE_CHARS,
  slideForPrompt,
} from "@/lib/ai-request-validation";
import { generateStructuredText, publicCliAiError } from "@/lib/cli-ai";
import { validateLocalAuthRequest } from "@/lib/local-auth-security";
import type { GeneratedSlide } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface FactCheckRequest {
  aiProvider?: unknown;
  slide: GeneratedSlide;
  sourceContent?: string;
  deckTitle?: string;
}

function isValidRequestBody(body: unknown): body is FactCheckRequest {
  if (!isRecord(body)) {
    return false;
  }

  return (
    (body.aiProvider === undefined ||
      isOneOf(body.aiProvider, ["codex", "claude-code"] as const)) &&
    isSafeSlideInput(body.slide) &&
    (body.sourceContent === undefined ||
      isBoundedString(body.sourceContent, MAX_SOURCE_CHARS)) &&
    (body.deckTitle === undefined || isBoundedString(body.deckTitle, 500))
  );
}

const RESPONSE_SCHEMA = {
  name: "slide_fact_check",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      warnings: {
        type: "array",
        items: { type: "string" },
      },
      suggestions: {
        type: "array",
        items: { type: "string" },
      },
      confidence: {
        type: "string",
        enum: ["high", "medium", "low"],
      },
    },
    required: ["warnings", "suggestions", "confidence"],
  },
} as const;

export async function POST(request: Request) {
  const localOnlyRejection = validateLocalAuthRequest(request);

  if (localOnlyRejection) {
    return NextResponse.json({ error: localOnlyRejection }, { status: 403 });
  }

  if (hasOversizedRequestBody(request)) {
    return NextResponse.json({ error: "요청 본문이 너무 큽니다." }, { status: 413 });
  }

  let body: FactCheckRequest;

  try {
    const json: unknown = await request.json();

    if (!isValidRequestBody(json)) {
      return NextResponse.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
    }

    body = json;
  } catch {
    return NextResponse.json({ error: "JSON 요청을 읽지 못했습니다." }, { status: 400 });
  }

  if (!body.slide || typeof body.slide.title !== "string") {
    return NextResponse.json({ error: "슬라이드 정보가 필요합니다." }, { status: 400 });
  }

  const slide = slideForPrompt(body.slide);
  const source = body.sourceContent?.trim() || "";
  const deckTitle = body.deckTitle?.trim() || "프레젠테이션";

  const userPrompt = [
    `덱 제목: ${deckTitle}`,
    "",
    "검증 대상 슬라이드:",
    `- 제목: ${slide.title}`,
    slide.subtitle ? `- 부제: ${slide.subtitle}` : "",
    slide.bullets.length > 0 ? `- bullet:\n${slide.bullets.map((b) => `  • ${b}`).join("\n")}` : "",
    slide.chart
      ? `- 차트: ${slide.chart.labels.join(", ")} / ${slide.chart.values.join(", ")}`
      : "",
    slide.kpiCards?.length
      ? `- KPI: ${slide.kpiCards.map((k) => `${k.label}=${k.value}`).join(", ")}`
      : "",
    slide.notes ? `- 발표자 노트: ${slide.notes.slice(0, 4000)}` : "",
    slide.sourceRefs?.length ? `- 출처 힌트: ${slide.sourceRefs.join(" / ")}` : "",
    "",
    source
      ? "원문·소스 (이 내용과 대조해 검증):\n" + source.slice(0, 12000)
      : "원문·소스가 제공되지 않았습니다. 일반 상식 기준으로 과장·단정·수치 오류 가능성만 짚어 주세요.",
    "",
    "한국어로 warnings(구체적 위험), suggestions(수정 제안)을 작성하세요.",
    "원문에 없는 수치·기관명·연도를 단정한 경우 warnings에 포함하세요.",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const generated = await generateStructuredText<{
      warnings?: string[];
      suggestions?: string[];
      confidence?: string;
    }>({
      provider: body.aiProvider,
      instructions:
        "너는 프레젠테이션 팩트체커다. 슬라이드의 주장·수치·기관명이 원문과 맞는지 검증하고, 과장·환각·근거 부족을 짚는다. 확실하지 않으면 suggestions에 완화 표현을 제안한다.",
      input: userPrompt,
      schema: RESPONSE_SCHEMA,
      timeoutMs: 180_000,
      maxOutputBytes: 256 * 1024,
    });
    const parsed = generated.data;

    return NextResponse.json({
      warnings: parsed.warnings ?? [],
      suggestions: parsed.suggestions ?? [],
      confidence: parsed.confidence ?? "medium",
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
