import { NextResponse } from "next/server";

import {
  buildThemeDesignHint,
  DESIGN_SYSTEM_AUTHORING_GUIDE,
} from "@/lib/slide-design-direction";
import { getTextModel } from "@/lib/openai-models";
import { enrichSlidesForImageDeck } from "@/lib/slide-image-prompts";
import { normalizeGeneratedSlides } from "@/lib/slide-utils";
import type { AISlide, GenerateSlidesRequest } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `너는 McKinsey·BCG급 경영진 프레젠테이션을 설계하는 시니어 프레젠테이션 디렉터다.
상업용 프리미엄 품질 덱을 만든다.

반드시 아래 JSON 형식으로만 응답해. 다른 텍스트 없이 순수 JSON만 출력해.

## 슬라이드 타입
- title: 표지 (히어로 이미지 필수)
- section: 섹션 구분
- content: 텍스트 중심
- image_content: 좌 텍스트 + 우 AI 이미지 (스토리텔링 슬라이드)
- chart: 데이터 인사이트 (네이티브 차트용)
- kpi: 전략 목표 KPI 카드
- comparison: Before/After 비교 (subtitle에 "Before vs After" 형식)
- summary: 마무리

## 액션 타이틀 (필수)
- 제목은 주제 라벨이 아니라 결론형 문장이어야 한다.
- 나쁜 예: "시장 분석", "1. Company Overview"
- 좋은 예: "중소기업 HR은 사람이 아니라 시간이 부족하다", "AI가 HR을 관리에서 전략으로 옮긴다"

## 콘텐츠 규칙
- 첫 슬라이드: type "title", imagePrompt 필수
- 마지막 슬라이드: type "summary"
- 사용자 지정 슬라이드 수를 정확히 맞춰라
- 슬라이드당 1 핵심 메시지 + **풍부한 본문**: bullet **6~10개**, 각 bullet은 **2~3문장(80~140자)** 으로 구체적 사실·근거·수치·사례를 담아라
- content·image_content·comparison 슬라이드: subtitle에 **맥락 1~2문장(40~90자)** 필수
- 직접 텍스트 입력 시 원문의 세부 정보를 잃지 말고 슬라이드에 고르게 배분하라 (과도한 압축·요약 금지)
- section으로 흐름을 나눠라
- 검증되지 않은 구체 수치·기관명·연도를 임의로 단정하지 마라

## 비주얼 규칙
- title, image_content 슬라이드: imagePrompt를 영문으로 작성 (프리미엄 일러스트 설명)
- Presenter 포맷: 전체 슬라이드의 40% 이상에 imagePrompt 필수 (title·image_content·section 일부)
- Detailed 포맷: 이미지는 표지+핵심 2~3장, 나머지는 content/chart/kpi
- Creative 스타일: 가능한 한 image_content 비중 확대, 풀비주얼 슬라이드
- 수치·비교가 필요하면 chart 또는 kpi 타입 사용
- chart: chartType, chartLabels, chartValues 제공 (값은 합리적 가정 또는 상대 비율)
- kpi: kpiCards 3~5개 (value, label, description)
- imagePrompt가 없는 슬라이드는 빈 문자열
- chart/kpi가 아닌 슬라이드는 chartType "none", chartLabels/chartValues 빈 배열, kpiCards 빈 배열`;

const IMAGE_DECK_SYSTEM_APPEND = `

## AI 이미지 덱 모드 (현재 요청 — 가장 중요)
각 슬라이드는 ChatGPT 이미지 생성(gpt-image)으로 만들어지는 **완성형 슬라이드 이미지 1장**이다.
너는 ChatGPT가 채팅에서 이미지 PPT를 만들 때처럼, 슬라이드마다 이미지 모델에 바로 넣을 **완전한 이미지 생성 프롬프트를 직접 작성**한다.

### designSystem (덱 전체 공통, 영문, 필수)
- 덱 전체에 일관 적용할 **프리미엄 디자인 시스템**을 작성한다. 추상적 형용사만 쓰지 말고 hex 색상, 타이포 스케일, 그리드, 카드 스타일, 반복 모티프를 **구체적으로** 명시.
- 모든 슬라이드가 같은 고급 덱(Apple Keynote / Stripe pitch / Gamma Pro)으로 보이게 하는 기준. **5~8문장.**

${DESIGN_SYSTEM_AUTHORING_GUIDE}

### 각 슬라이드 imagePrompt (영문, 필수 — 가장 공들일 것)
이미지 모델에 그대로 전달된다. **OpenAI artifact spec** 형식으로 작성 — 일러스트 설명이 아니라 완성 슬라이드 제작 명세.

반드시 포함:
0. **DESIGN 블록** — BACKGROUND, TYPOGRAPHY, LAYOUT(슬라이드별 고유 패턴), COMPONENTS, MEDIUM & LIGHTING, ACCENT USAGE, AVOID
1. **레이아웃 다양화** — 연속 3장 이상 동일한 title+bullet+이미지 패턴 금지. 슬라이드 타입·내용에 맞는 레이아웃 선택 (표지 히어로, 50/50 스플릿, stat block, 2단 카드 등)
2. **렌더할 한국어 텍스트 전문** — "Render this Korean text exactly:" 뒤에 「」로 헤드라인, subtitle, bullet 전부. Pretendard/Noto Sans 스타일.
3. **비주얼** — 덱 전체와 동일한 medium(수채화/플랫벡터/에디토리얼 사진 중 하나). 클립아트·스톡 핸드셰이크·컬러 원 안 아이콘 금지.
4. 슬라이드 유형별 연출 + **구체적 그리드 배치**(예: headline top-left 8%, body two-column 40/40%)

### JSON 필드 규칙 (image-deck)
- title/subtitle/bullets: **imagePrompt에 넣은 한국어 카피와 동일하게** 채워라. bullets는 content 슬라이드당 **최소 6개** 목표.
- chart 타입: chartLabels/chartValues를 채우고, imagePrompt에도 동일 수치를 인포그래픽으로 렌더하라고 지시.
- kpi 타입: kpiCards를 채우고, imagePrompt에도 동일 카드 내용 렌더 지시. description은 1~2문장.
- notes: 발표자 노트 (한국어 **3~5문장**, 슬라이드에 안 들어간 보충 설명 포함).`;

const EDITABLE_DESIGN_SYSTEM_NOTE = "\n- designSystem 필드는 빈 문자열로 출력해라 (편집형 모드에서는 사용하지 않음).";

const RESPONSE_SCHEMA = {
  name: "premium_slide_deck",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      designSystem: { type: "string" },
      slides: {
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
            subtitle: { type: "string" },
            bullets: {
              type: "array",
              items: { type: "string" },
            },
            notes: { type: "string" },
            imagePrompt: { type: "string" },
            chartType: {
              type: "string",
              enum: ["none", "bar", "line", "pie", "doughnut"],
            },
            chartLabels: {
              type: "array",
              items: { type: "string" },
            },
            chartValues: {
              type: "array",
              items: { type: "number" },
            },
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
    },
    required: ["designSystem", "slides"],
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
    return JSON.parse(withoutFence) as { designSystem?: string; slides?: AISlide[] };
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(withoutFence.slice(start, end + 1)) as {
        designSystem?: string;
        slides?: AISlide[];
      };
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
      {
        error:
          "OPENAI_API_KEY가 설정되지 않았습니다. `.env` 파일의 OPENAI_API_KEY= 뒤에 키를 넣고 서버를 재시작하세요.",
      },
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
  const textModel = getTextModel();
  const deckFormat = body.deckFormat ?? "presenter";
  const visualStyle = body.visualStyle ?? "professional";
  const deckRenderMode = body.deckRenderMode ?? "image-deck";
  const minImageSlides =
    deckRenderMode === "image-deck"
      ? body.slideCount
      : deckFormat === "presenter"
        ? Math.max(2, Math.ceil(body.slideCount * 0.4))
        : Math.max(1, Math.min(3, Math.ceil(body.slideCount * 0.25)));

  const userPrompt = [
    `콘텐츠 모드: ${isAIMode ? "AI 생성 모드" : "직접 텍스트 입력 모드"}`,
    `프레젠테이션 제목: ${body.title}`,
    `목적 / 대상: ${body.purpose || "(추가 설명 없음)"}`,
    `톤앤매너: ${body.tone}`,
    `덱 포맷: ${deckFormat === "presenter" ? "Presenter Slides (텍스트 최소·비주얼 중심)" : "Detailed Deck (풍부한 bullet·문서형)"}`,
    `비주얼 스타일: ${visualStyle}`,
    `출력 방식: ${deckRenderMode === "image-deck" ? "AI 이미지 덱 (ChatGPT 이미지가 텍스트·디자인 모두 생성)" : "편집형 PPT (네이티브 텍스트·차트)"}`,
    `슬라이드 수: 정확히 ${body.slideCount}장`,
    `선택 테마: ${body.theme}`,
    `선택 폰트: ${body.font}`,
    deckRenderMode === "image-deck"
      ? `디자인 방향 (designSystem·imagePrompt DESIGN 블록에 반영): ${buildThemeDesignHint(body.theme, visualStyle, body.stylePrompt)}`
      : "",
    body.stylePrompt?.trim() ? `스타일 커스텀 지시: ${body.stylePrompt.trim()}` : "",
    "",
    deckRenderMode === "image-deck"
      ? "AI 이미지 덱: 먼저 designSystem(visual system lock: hex 4색, 폰트, image medium, mood)을 확정한 뒤 슬라이드별 artifact-spec imagePrompt 작성. 레이아웃은 슬라이드마다 다르게. ChatGPT 기본 템플릿(네이비+3불릿+스톡) 금지."
      : `품질 기준: imagePrompt 슬라이드 최소 ${minImageSlides}장 이상.`,
    deckFormat === "presenter"
      ? "Presenter: 비주얼은 강하게 유지하되 bullet 6~8개, subtitle 필수. 텍스트를 줄이지 마라."
      : "Detailed: bullet 8~12개, chart/kpi·subtitle로 문서형 정보 밀도 확보.",
    visualStyle === "creative"
      ? "Creative: 대부분 슬라이드에 강한 비주얼(image_content)을 배치."
      : "",
    "",
    body.approvedOutline && body.approvedOutline.length > 0
      ? [
          "사용자가 승인한 아웃라인을 반드시 따르라:",
          ...body.approvedOutline.map(
            (item) =>
              `${item.slideNumber}. [${item.type}] ${item.title} — ${item.summary}`,
          ),
          "",
        ].join("\n")
      : "",
    isAIMode
      ? "사용자가 본문을 직접 주지 않아도 된다. 제목과 목적만으로 발표 콘텐츠를 스스로 기획해라."
      : "아래 원문을 근거로 슬라이드별 구조를 재구성해라. 원문의 세부 사실·수치·사례·인용을 최대한 보존하고 슬라이드에 고르게 배분하라. 한 슬라이드에 정보가 부족하면 bullet 수와 길이를 늘려라.",
    "",
    isAIMode ? "추가 가이드:" : "발표 원문:",
    body.content.trim() || (isAIMode ? "(추가 가이드 없음)" : "(원문 없음)"),
  ].join("\n");

  const maxOutputTokens =
    deckRenderMode === "image-deck"
      ? Math.min(3600 + body.slideCount * 1100, 20000)
      : Math.min(2400 + body.slideCount * 480, 16000);

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: textModel,
        instructions:
          deckRenderMode === "image-deck"
            ? SYSTEM_PROMPT + IMAGE_DECK_SYSTEM_APPEND
            : SYSTEM_PROMPT + EDITABLE_DESIGN_SYSTEM_NOTE,
        input: userPrompt,
        temperature: isAIMode ? 0.5 : 0.3,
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
    let slides = normalizeGeneratedSlides(parsed.slides, {
      title: body.title,
      purpose: body.purpose,
      slideCount: body.slideCount,
      content: body.content,
      blueprintOnly: deckRenderMode === "image-deck",
    });

    const designSystem = parsed.designSystem?.trim() || "";

    if (deckRenderMode === "image-deck") {
      slides = enrichSlidesForImageDeck(slides, {
        theme: body.theme,
        visualStyle,
        deckFormat,
        deckTitle: body.title,
        stylePrompt: body.stylePrompt,
        purpose: body.purpose,
        tone: body.tone,
        content: body.content,
        designSystem,
      });
    }

    return NextResponse.json({ slides, designSystem, model: textModel, deckRenderMode });
  } catch (error) {
    const message = error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
