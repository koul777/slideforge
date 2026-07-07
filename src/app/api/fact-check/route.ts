import { NextResponse } from "next/server";

import { getTextModel } from "@/lib/openai-models";
import type { GeneratedSlide } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface FactCheckRequest {
  slide: GeneratedSlide;
  sourceContent?: string;
  deckTitle?: string;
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

function extractJsonPayload(text: string) {
  const trimmed = text.trim();
  const withoutFence = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/, "")
    .trim();

  try {
    return JSON.parse(withoutFence) as {
      warnings?: string[];
      suggestions?: string[];
      confidence?: string;
    };
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(withoutFence.slice(start, end + 1)) as {
        warnings?: string[];
        suggestions?: string[];
        confidence?: string;
      };
    }

    throw new Error("OpenAI 응답에서 JSON을 추출하지 못했습니다.");
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY가 설정되지 않았습니다." },
      { status: 500 },
    );
  }

  let body: FactCheckRequest;

  try {
    body = (await request.json()) as FactCheckRequest;
  } catch {
    return NextResponse.json({ error: "JSON 요청을 읽지 못했습니다." }, { status: 400 });
  }

  if (!body.slide || typeof body.slide.title !== "string") {
    return NextResponse.json({ error: "슬라이드 정보가 필요합니다." }, { status: 400 });
  }

  const slide = body.slide;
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
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: getTextModel(),
        instructions:
          "너는 프레젠테이션 팩트체커다. 슬라이드의 주장·수치·기관명이 원문과 맞는지 검증하고, 과장·환각·근거 부족을 짚는다. 확실하지 않으면 suggestions에 완화 표현을 제안한다.",
        input: userPrompt,
        temperature: 0.2,
        max_output_tokens: 1200,
        text: {
          format: {
            type: "json_schema",
            ...RESPONSE_SCHEMA,
          },
        },
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text();

      return NextResponse.json(
        { error: "OpenAI API 호출에 실패했습니다.", detail: errorText },
        { status: response.status },
      );
    }

    const data = (await response.json()) as {
      output_text?: string;
      output?: Array<{
        type?: string;
        content?: Array<{ type?: string; text?: string }>;
      }>;
    };

    const rawText =
      data.output_text?.trim() ||
      (data.output ?? [])
        .flatMap((item) => item.content ?? [])
        .filter((part) => part.type === "output_text" && typeof part.text === "string")
        .map((part) => part.text)
        .join("\n")
        .trim();

    if (!rawText) {
      return NextResponse.json({ error: "OpenAI 응답이 비어 있습니다." }, { status: 502 });
    }

    const parsed = extractJsonPayload(rawText);

    return NextResponse.json({
      warnings: parsed.warnings ?? [],
      suggestions: parsed.suggestions ?? [],
      confidence: parsed.confidence ?? "medium",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "팩트체크 중 오류";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
