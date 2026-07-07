import { NextResponse } from "next/server";

import { getTextModel } from "@/lib/openai-models";
import { normalizeGeneratedSlides } from "@/lib/slide-utils";
import type { AISlide, GeneratedSlide, Tone } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RegenerateSlideRequest {
  slide: GeneratedSlide;
  deckTitle: string;
  purpose: string;
  tone: Tone;
  instruction?: string;
  preferredLayoutType?: GeneratedSlide["type"];
}

const SINGLE_SLIDE_SCHEMA = {
  name: "single_slide",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      slide: {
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
          subtitle: { type: "string" },
          bullets: { type: "array", items: { type: "string" } },
          notes: { type: "string" },
          imagePrompt: { type: "string" },
          chartType: { type: "string", enum: ["none", "bar", "line", "pie", "doughnut"] },
          chartLabels: { type: "array", items: { type: "string" } },
          chartValues: { type: "array", items: { type: "number" } },
          kpiCards: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                value: { type: "string" },
                label: { type: "string" },
                description: { type: "string" },
              },
              required: ["value", "label", "description"],
            },
          },
        },
        required: [
          "slideNumber",
          "type",
          "title",
          "subtitle",
          "bullets",
          "notes",
          "imagePrompt",
          "chartType",
          "chartLabels",
          "chartValues",
          "kpiCards",
        ],
      },
    },
    required: ["slide"],
  },
} as const;

function extractJson(text: string) {
  const trimmed = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/, "")
    .trim();

  return JSON.parse(trimmed) as { slide: AISlide };
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ error: "OPENAI_API_KEY 미설정" }, { status: 500 });
  }

  let body: RegenerateSlideRequest;

  try {
    body = (await request.json()) as RegenerateSlideRequest;
  } catch {
    return NextResponse.json({ error: "잘못된 요청" }, { status: 400 });
  }

  const prompt = [
    "이 슬라이드 1장만 프리미엄 프레젠테이션 품질로 다시 작성해.",
    "- 제목은 액션 타이틀(결론형 문장)",
    "- subtitle 1~2문장, bullet 6~10개(각 80~140자, 구체적 사실·근거 포함)",
    "- type에 맞게 imagePrompt/chart/kpi 포함. imagePrompt에 렌더할 한국어 텍스트 전부 포함",
    body.preferredLayoutType
      ? `- 레이아웃 힌트: 가능하면 type을 "${body.preferredLayoutType}"로 맞춰라.`
      : "",
    body.instruction ? `사용자 수정 지시: ${body.instruction}` : "",
    `덱 제목: ${body.deckTitle}`,
    `목적: ${body.purpose}`,
    `톤: ${body.tone}`,
    "현재 슬라이드:",
    JSON.stringify(body.slide, null, 2),
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: getTextModel(),
      instructions:
        "프레젠테이션 슬라이드 1장을 JSON으로만 반환. 허위 통계 금지. 정보 밀도 높게 — bullet 6개 이상. imagePrompt에 DESIGN 블록(hex 팔레트, 타이포, 레이아웃) + 한국어 카피 포함. Apple Keynote/Gamma Pro급 세련된 디자인, 클립아트·기본 PPT 느낌 금지.",
      input: prompt,
      temperature: 0.45,
      max_output_tokens: 3600,
      text: { format: { type: "json_schema", ...SINGLE_SLIDE_SCHEMA } },
    }),
  });

  if (!response.ok) {
    return NextResponse.json({ error: await response.text() }, { status: response.status });
  }

  const data = (await response.json()) as {
    output_text?: string;
    output?: Array<{ content?: Array<{ text?: string }> }>;
  };

  const raw =
    data.output_text?.trim() ||
    (data.output ?? [])
      .flatMap((item) => item.content ?? [])
      .map((part) => part.text)
      .join("")
      .trim();

  if (!raw) {
    return NextResponse.json({ error: "응답 없음" }, { status: 502 });
  }

  const parsed = extractJson(raw);
  const [normalized] = normalizeGeneratedSlides([parsed.slide], {
    title: body.deckTitle,
    purpose: body.purpose,
    slideCount: 1,
    content: "",
  });

  const slide: GeneratedSlide = {
    ...normalized,
    id: body.slide.id,
    slideNumber: body.slide.slideNumber,
  };

  return NextResponse.json({ slide });
}
