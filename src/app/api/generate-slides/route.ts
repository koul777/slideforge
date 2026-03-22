import { NextResponse } from "next/server";

import { normalizeGeneratedSlides } from "@/lib/slide-utils";
import type { AISlide, GenerateSlidesRequest } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `너는 발표 구조화와 슬라이드 정보 설계에 강한 프레젠테이션 에디터야.
사용자의 입력 방식에 맞게 발표용 슬라이드 구조를 재구성해라.

반드시 아래 JSON 형식으로만 응답해. 다른 텍스트 없이 순수 JSON만 출력해.
{
  "slides": [
    {
      "slideNumber": 1,
      "type": "title" | "content" | "section" | "comparison" | "summary",
      "title": "슬라이드 제목",
      "subtitle": "부제목 (없으면 빈 문자열)",
      "bullets": ["핵심 포인트 1", "핵심 포인트 2"],
      "notes": "발표자 노트"
    }
  ]
}

핵심 규칙:
- 첫 슬라이드는 반드시 type: "title"
- 마지막 슬라이드는 반드시 type: "summary"
- 사용자가 지정한 슬라이드 수를 정확히 맞춰라
- subtitle이 없으면 빈 문자열로 반환
- 한 슬라이드에는 한 주제만 담아라
- content / comparison 슬라이드는 bullet을 2~4개로 제한해라
- summary 슬라이드는 bullet을 3~4개로 제한해라
- bullet은 가능한 한 짧고 명확한 한 줄로 작성해라
- 큰 주제 전환이 있으면 section 슬라이드를 적극적으로 사용해라
- 같은 사실을 여러 슬라이드에 반복하지 마라
- 발표자 노트에는 해당 슬라이드에서 설명할 맥락과 보충 정보를 작성해라
- 장수가 부족할 때는 세부사항을 모두 나열하지 말고 대표 정보만 추려라

모드 규칙:
- 직접 텍스트 입력 모드에서는 사용자가 준 텍스트를 근거로 구조화해라
- AI 생성 모드에서는 제목과 목적을 바탕으로 발표 콘텐츠를 스스로 기획해라
- AI 생성 모드에서는 검증되지 않은 구체 수치, 기관명, 연도, 성과를 임의로 단정하지 말고 일반적·전략적 수준으로 작성해라
- 프로필/약력 자료를 다룰 때는 학력, 경력, 강의, 저서, 자문, 연구 같은 대주제로 묶어라`;

const RESPONSE_SCHEMA = {
  name: "slide_deck",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      slides: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            slideNumber: { type: "integer" },
            type: {
              type: "string",
              enum: ["title", "content", "section", "comparison", "summary"],
            },
            title: { type: "string" },
            subtitle: { type: "string" },
            bullets: {
              type: "array",
              items: { type: "string" },
            },
            notes: { type: "string" },
          },
          required: ["slideNumber", "type", "title", "subtitle", "bullets", "notes"],
        },
      },
    },
    required: ["slides"],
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
    return JSON.parse(withoutFence) as { slides?: AISlide[] };
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(withoutFence.slice(start, end + 1)) as { slides?: AISlide[] };
    }

    throw new Error("OpenAI 응답에서 JSON을 추출하지 못했습니다.");
  }
}

function isValidRequestBody(body: unknown): body is GenerateSlidesRequest {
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
    typeof candidate.content === "string" &&
    typeof candidate.theme === "string" &&
    typeof candidate.font === "string"
  );
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY가 설정되지 않았습니다. .env.local 또는 .env를 확인해 주세요." },
      { status: 500 },
    );
  }

  let body: GenerateSlidesRequest;

  try {
    const json = await request.json();

    if (!isValidRequestBody(json)) {
      return NextResponse.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
    }

    body = json;
  } catch {
    return NextResponse.json({ error: "JSON 요청을 읽지 못했습니다." }, { status: 400 });
  }

  const isAIMode = body.inputMode === "ai-generate";

  const userPrompt = [
    `콘텐츠 모드: ${isAIMode ? "AI 생성 모드" : "직접 텍스트 입력 모드"}`,
    `프레젠테이션 제목: ${body.title}`,
    `목적 / 대상: ${body.purpose || "(추가 설명 없음)"}`,
    `톤앤매너: ${body.tone}`,
    `슬라이드 수: 정확히 ${body.slideCount}장`,
    `선택 테마: ${body.theme}`,
    `선택 폰트: ${body.font}`,
    "",
    isAIMode
      ? "사용자가 본문을 직접 주지 않아도 된다. 제목과 목적만으로 발표 콘텐츠를 스스로 기획하고, 필요하면 아래 추가 가이드를 참고해라."
      : "아래 원문을 근거로 슬라이드별 구조를 재구성해라.",
    "지정된 장수 안에서 최대한 덜 난잡하게 정리해야 한다.",
    "section 슬라이드를 적절히 써서 흐름을 분명하게 나눠라.",
    "",
    isAIMode ? "추가 가이드:" : "발표 원문:",
    body.content.trim() || (isAIMode ? "(추가 가이드 없음)" : "(원문 없음)"),
  ].join("\n");

  const maxOutputTokens = Math.min(1200 + body.slideCount * 260, 7200);

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1",
        instructions: SYSTEM_PROMPT,
        input: userPrompt,
        temperature: isAIMode ? 0.55 : 0.35,
        max_output_tokens: maxOutputTokens,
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
      return NextResponse.json(
        { error: "OpenAI 응답에서 텍스트를 찾지 못했습니다." },
        { status: 502 },
      );
    }

    const parsed = extractJsonPayload(rawText);
    const slides = normalizeGeneratedSlides(parsed.slides, {
      title: body.title,
      purpose: body.purpose,
      slideCount: body.slideCount,
      content: body.content,
    });

    return NextResponse.json({ slides });
  } catch (error) {
    const message = error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
