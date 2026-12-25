import { NextResponse } from "next/server";

import {
  hasOversizedRequestBody,
  isBoundedString,
  isOneOf,
  isRecord,
  isSafeSlideInput,
  MAX_SOURCE_CHARS,
  SLIDE_TYPES,
  slideForPrompt,
} from "@/lib/ai-request-validation";
import { CliAiError, generateStructuredText, publicCliAiError } from "@/lib/cli-ai";
import { polishGeneratedSlides } from "@/lib/deck-polish";
import { validateLocalAuthRequest } from "@/lib/local-auth-security";
import { buildThemeDesignHint } from "@/lib/slide-design-direction";
import { normalizeGeneratedSlides } from "@/lib/slide-utils";
import type {
  AISlide,
  DeckFormat,
  DeckRenderMode,
  GeneratedSlide,
  ThemeId,
  Tone,
  VisualStyle,
} from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RegenerateSlideRequest {
  aiProvider?: unknown;
  slide: GeneratedSlide;
  deckTitle: string;
  purpose: string;
  tone: Tone;
  instruction?: string;
  preferredLayoutType?: GeneratedSlide["type"];
  deckFormat?: DeckFormat;
  deckRenderMode?: DeckRenderMode;
  visualStyle?: VisualStyle;
  theme?: ThemeId;
  stylePrompt?: string;
  content?: string;
}

function isValidRequestBody(body: unknown): body is RegenerateSlideRequest {
  if (!isRecord(body)) {
    return false;
  }

  return (
    (body.aiProvider === undefined ||
      isOneOf(body.aiProvider, ["codex", "claude-code"] as const)) &&
    isSafeSlideInput(body.slide) &&
    isBoundedString(body.deckTitle, 500, 1) &&
    isBoundedString(body.purpose, 4000) &&
    isOneOf(body.tone, ["business", "casual", "academic", "minimal"] as const) &&
    (body.instruction === undefined || isBoundedString(body.instruction, 10_000)) &&
    (body.deckFormat === undefined ||
      isOneOf(body.deckFormat, ["presenter", "detailed"] as const)) &&
    (body.deckRenderMode === undefined ||
      isOneOf(body.deckRenderMode, ["editable", "image-deck"] as const)) &&
    (body.visualStyle === undefined ||
      isOneOf(
        body.visualStyle,
        ["professional", "creative", "bold-playful", "minimal"] as const,
      )) &&
    (body.theme === undefined ||
      isOneOf(
        body.theme,
        [
          "modern-dark",
          "clean-white",
          "gradient-blue",
          "nature-green",
          "corporate-navy",
          "creative-coral",
        ] as const,
      )) &&
    (body.stylePrompt === undefined || isBoundedString(body.stylePrompt, 10_000)) &&
    (body.content === undefined || isBoundedString(body.content, MAX_SOURCE_CHARS)) &&
    (body.preferredLayoutType === undefined ||
      isOneOf(body.preferredLayoutType, SLIDE_TYPES))
  );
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
          sourceRefs: { type: "array", items: { type: "string" } },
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
          "sourceRefs",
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

export async function POST(request: Request) {
  const localOnlyRejection = validateLocalAuthRequest(request);

  if (localOnlyRejection) {
    return NextResponse.json({ error: localOnlyRejection }, { status: 403 });
  }

  if (hasOversizedRequestBody(request)) {
    return NextResponse.json({ error: "요청 본문이 너무 큽니다." }, { status: 413 });
  }

  let body: RegenerateSlideRequest;

  try {
    const json: unknown = await request.json();

    if (!isValidRequestBody(json)) {
      return NextResponse.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
    }

    body = json;
  } catch {
    return NextResponse.json({ error: "잘못된 요청" }, { status: 400 });
  }

  const deckRenderMode = body.deckRenderMode ?? "editable";
  const isImageDeck = deckRenderMode === "image-deck";
  const designDirection =
    body.theme && body.visualStyle
      ? buildThemeDesignHint(body.theme, body.visualStyle, body.stylePrompt)
      : body.stylePrompt?.trim() || "";
  const prompt = [
    "이 슬라이드 1장만 편집 가능한 프리미엄 프레젠테이션 품질로 다시 작성해.",
    "- 제목은 액션 타이틀(결론형 문장)",
    "- subtitle은 짧은 맥락 문장, bullet은 실제 캔버스에 맞는 구체적인 3~6개",
    "- sourceRefs는 원문 섹션명·파일명·URL·데이터 표명 등 근거 추적 힌트 1~3개. 없으면 빈 배열",
    isImageDeck
      ? "- imagePrompt는 영문으로 작성한다. 완성형 16:9 슬라이드 이미지 지시이며, 카드 본문 22~26pt 느낌, 작은 캡션 금지, JSON의 title/subtitle/bullets 전부를 한국어로 정확히 렌더하라고 써라."
      : "- imagePrompt는 빈 문자열. 네이티브 텍스트·카드·차트·KPI로 구성",
    body.preferredLayoutType
      ? `- 레이아웃 힌트: 가능하면 type을 "${body.preferredLayoutType}"로 맞춰라.`
      : "",
    body.deckFormat ? `덱 포맷: ${body.deckFormat}` : "",
    body.visualStyle ? `비주얼 스타일: ${body.visualStyle}` : "",
    body.theme ? `테마: ${body.theme}` : "",
    designDirection
      ? `선택 디자인 시스템 (현재 덱 마스터와 일치시킬 것):\n${designDirection}`
      : "",
    body.instruction ? `사용자 수정 지시: ${body.instruction}` : "",
    `덱 제목: ${body.deckTitle}`,
    `목적: ${body.purpose}`,
    `톤: ${body.tone}`,
    body.content?.trim()
      ? `원문/자료 근거(허위 수치 추가 금지):\n${body.content.trim().slice(0, 12000)}`
      : "",
    "현재 슬라이드:",
    JSON.stringify(slideForPrompt(body.slide), null, 2),
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const generated = await generateStructuredText<{ slide: AISlide }>({
      provider: body.aiProvider,
      instructions:
        isImageDeck
          ? "프레젠테이션 슬라이드 1장을 JSON으로만 반환한다. 허위 통계·기관명·연도는 만들지 않는다. 액션 타이틀, subtitle, 구체적인 bullet 3~6개, 근거가 보이는 notes를 작성한다. imagePrompt는 영문으로 작성하고 16:9 전체 슬라이드, 7% 안전 여백, card body 22~26pt feel, tiny captions 금지, Render this Korean text exactly 섹션을 포함한다."
          : "편집 가능한 프레젠테이션 슬라이드 1장을 JSON으로만 반환한다. 허위 통계·기관명·연도는 만들지 않는다. 강한 정보 위계와 정돈된 16:9 레이아웃을 전제로 subtitle과 구체적인 bullet 3~6개를 작성한다. imagePrompt는 빈 문자열로 반환하고 chart·kpi는 근거가 있을 때만 사용한다.",
      input: prompt,
      schema: SINGLE_SLIDE_SCHEMA,
      timeoutMs: 240_000,
      maxOutputBytes: 768 * 1024,
    });
    const [normalized] = normalizeGeneratedSlides([generated.data.slide], {
      title: body.deckTitle,
      purpose: body.purpose,
      blueprintOnly: isImageDeck,
      singleSlide: true,
    });
    if (!normalized) {
      throw new CliAiError(
        "invalid_output",
        "AI가 슬라이드 내용을 보내지 않았습니다. 지금 슬라이드는 그대로 두었으니 다시 시도해 주세요.",
        502,
      );
    }

    const [polished] = polishGeneratedSlides([normalized], {
      deckTitle: body.deckTitle,
      purpose: body.purpose,
      content: body.content ?? "",
      deckRenderMode,
    });

    const slide: GeneratedSlide = {
      ...polished,
      id: body.slide.id,
      slideNumber: body.slide.slideNumber,
    };

    return NextResponse.json({
      slide,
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
