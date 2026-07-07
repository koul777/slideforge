import { NextResponse } from "next/server";

import { getTextModel } from "@/lib/openai-models";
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

function extractJsonPayload(text: string) {
  const trimmed = text.trim();
  const withoutFence = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/, "")
    .trim();

  try {
    return JSON.parse(withoutFence) as { outline?: OutlineSlide[] };
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(withoutFence.slice(start, end + 1)) as { outline?: OutlineSlide[] };
    }

    throw new Error("OpenAI 응답에서 JSON을 추출하지 못했습니다.");
  }
}

function isValidBody(body: unknown): body is GenerateOutlineRequest {
  if (!body || typeof body !== "object") {
    return false;
  }

  const candidate = body as Record<string, unknown>;

  return (
    typeof candidate.inputMode === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.purpose === "string" &&
    typeof candidate.tone === "string" &&
    typeof candidate.slideCount === "number" &&
    typeof candidate.content === "string"
  );
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ error: "OPENAI_API_KEY가 설정되지 않았습니다." }, { status: 500 });
  }

  let body: GenerateOutlineRequest;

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
  const textModel = getTextModel();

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
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: textModel,
        instructions,
        input: userPrompt,
        temperature: 0.4,
        max_output_tokens: Math.min(800 + body.slideCount * 80, 4000),
        text: {
          format: {
            type: "json_schema",
            ...OUTLINE_SCHEMA,
          },
        },
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json(
        { error: "아웃라인 생성에 실패했습니다.", detail: errorText },
        { status: response.status },
      );
    }

    const data = (await response.json()) as {
      output_text?: string;
      output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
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
      return NextResponse.json({ error: "아웃라인 응답이 비어 있습니다." }, { status: 502 });
    }

    const parsed = extractJsonPayload(rawText);
    const outline = (parsed.outline ?? []).slice(0, body.slideCount);

    return NextResponse.json({ outline, model: textModel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "알 수 없는 오류";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
