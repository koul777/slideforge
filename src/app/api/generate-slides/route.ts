import { NextResponse } from "next/server";

import {
  buildThemeDesignHint,
  DESIGN_SYSTEM_AUTHORING_GUIDE,
} from "@/lib/slide-design-direction";
import {
  hasOversizedRequestBody,
  isBoundedString,
  isOneOf,
  isRecord,
  isValidSlideCount,
  MAX_SOURCE_CHARS,
  SLIDE_TYPES,
} from "@/lib/ai-request-validation";
import { generateStructuredText, publicCliAiError } from "@/lib/cli-ai";
import { validateLocalAuthRequest } from "@/lib/local-auth-security";
import { enrichSlidesForImageDeck } from "@/lib/slide-image-prompts";
import { normalizeGeneratedSlides } from "@/lib/slide-utils";
import type { AISlide, GenerateSlidesRequest } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `너는 콘텐츠에 맞는 슬라이드 디자인을 설계하는 시니어 프레젠테이션 디렉터다.
ChatGPT 채팅에서 이미지 슬라이드를 만들 때처럼, **각 슬라이드의 내용·목적에 따라** 레이아웃·배경 밝기·시각 밀도를 다르게 선택한다. 한 가지 템플릿을 덱 전체에 강제하지 마라.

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
- **이중 구조 (image-deck 필수)**:
  - **JSON bullets/notes**: content 슬라이드당 **5~8개**, 각 **60~120자** — 구체적 사실·절차·수치 포함
  - **imagePrompt**: JSON의 title·subtitle·bullets **전부** 이미지에 렌더. 카드 그리드·2단 컬럼·푸터 행으로 배치. **축약·생략 금지** — 글자 많으면 카드 body 폰트를 작게(12~15pt 느낌) 해서 넣기. 제목만 크게 3단어 찍고 끝내기 **절대 금지**
- content·image_content·comparison: subtitle 1~2문장(50~100자)
- 직접 텍스트 입력: 원문 정보를 bullets와 imagePrompt 양쪽에 빠짐없이 반영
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
각 슬라이드는 gpt-image로 만들어지는 **완성형 슬라이드 이미지 1장**이다.

**품질 하한선:** 깔끔하게(정렬·여백·선명한 한글·겹침 없음) + **내용 빽빽하게**(ChatGPT 채팅 슬라이드처럼 카드·본문에 실제 글 많이).
**금지 패턴:** 제목 1~3단어만 초대형으로 표시하고 나머지 캔버스 비우기.

### designSystem (덱 공통, 영문, 필수)
- 공통: 폰트, 아이콘 스타일, 간격 리듬, 깔끔함 + **밀도**(body는 작은~중간 크기로 카드에 많이)
- 가변: 배경, 강조색, 레이아웃. **5~8문장.**

${DESIGN_SYSTEM_AUTHORING_GUIDE}

**색상:** 무채색·회색만 쓰지 마라. 카드·아이콘·헤더에 선명한 accent hex 2~3색.

### 각 슬라이드 imagePrompt (영문, 필수)
**깔끔함 + 밀도 → 콘텐츠 역할 → 레이아웃 → DESIGN(타이포 스케일 명시) → 한국어 전문**

반드시 포함:
0. CONTENT ROLE + LAYOUT PATTERN (존 %)
1. DESIGN 블록 — TYPOGRAPHY에 headline/card title/card body pt 스케일 명시 (body 12~15pt feel)
2. **Render this Korean text exactly** — title, subtitle, **bullets 전부** 존별·카드별 나열. 6개 기능이면 CARD 1~6 각각 title+body
3. 캔버스 16:9 전체, 7% 안전 여백

### JSON 필드 규칙 (image-deck)
- title/subtitle/bullets: 풍부한 본문(5~8). **imagePrompt 한국어 = JSON과 동일 내용** (레이아웃만 다름)
- chart/kpi: 라벨·수치·설명 전부 인포그래픽에
- notes: 이미지에 못 넣은 보충만`;

const EDITABLE_SYSTEM_APPEND = `

## 편집형 PPT 모드 (현재 요청 — 가장 중요)
- designSystem은 빈 문자열, 모든 imagePrompt는 빈 문자열로 반환한다. 이미지 생성은 요구하지 않는다.
- title·section·content·comparison·summary·chart·kpi를 내용에 맞게 섞고 같은 레이아웃을 반복하지 않는다.
- 제목은 결론을 먼저 말하는 액션 타이틀로 쓰고, subtitle 또는 짧은 eyebrow로 맥락을 보완한다.
- 본문 슬라이드는 실제 캔버스에 들어갈 수 있는 구체적인 bullet 3~6개를 사용한다. 간결하되 핵심 근거·절차·사례는 보존한다.
- 16:9 안전 여백, 강한 정보 위계, 정돈된 카드·컬럼·강조색을 전제로 콘텐츠를 구조화한다.
- 비교는 명확한 양쪽 구조, chart·kpi는 제공된 근거가 있을 때만 사용한다. 검증되지 않은 수치나 기관명은 만들지 않는다.
- 첫 장은 title, 마지막 장은 summary를 유지하고 사용자가 승인한 아웃라인과 원문을 우선한다.`;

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

type GenerateSlidesWithProvider = GenerateSlidesRequest & { aiProvider?: unknown };

function isValidRequestBody(body: unknown): body is GenerateSlidesWithProvider {
  if (!isRecord(body)) {
    return false;
  }

  const outlineIsValid =
    body.approvedOutline === undefined ||
    (Array.isArray(body.approvedOutline) &&
      body.approvedOutline.length <= 30 &&
      body.approvedOutline.every(
        (item) =>
          isRecord(item) &&
          Number.isInteger(item.slideNumber) &&
          Number(item.slideNumber) >= 1 &&
          Number(item.slideNumber) <= 30 &&
          isOneOf(item.type, SLIDE_TYPES) &&
          isBoundedString(item.title, 500, 1) &&
          isBoundedString(item.summary, 4000),
      ));

  return (
    (body.aiProvider === undefined ||
      isOneOf(body.aiProvider, ["codex", "claude-code"] as const)) &&
    isOneOf(body.inputMode, ["ai-generate", "direct-text"] as const) &&
    isBoundedString(body.title, 300, 1) &&
    isBoundedString(body.purpose, 4000) &&
    isOneOf(body.tone, ["business", "casual", "academic", "minimal"] as const) &&
    isValidSlideCount(body.slideCount) &&
    isBoundedString(body.content, MAX_SOURCE_CHARS) &&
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
    ) &&
    isOneOf(body.font, ["Pretendard", "Noto Sans KR", "IBM Plex Sans KR"] as const) &&
    (body.deckFormat === undefined ||
      isOneOf(body.deckFormat, ["presenter", "detailed"] as const)) &&
    (body.visualStyle === undefined ||
      isOneOf(
        body.visualStyle,
        ["professional", "creative", "bold-playful", "minimal"] as const,
      )) &&
    (body.generationMode === undefined ||
      isOneOf(body.generationMode, ["quick", "guide"] as const)) &&
    (body.deckRenderMode === undefined ||
      isOneOf(body.deckRenderMode, ["editable", "image-deck"] as const)) &&
    (body.stylePrompt === undefined || isBoundedString(body.stylePrompt, 10_000)) &&
    outlineIsValid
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

  let body: GenerateSlidesWithProvider;

  try {
    const json: unknown = await request.json();

    if (!isValidRequestBody(json)) {
      return NextResponse.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
    }

    body = json;
  } catch {
    return NextResponse.json({ error: "JSON 요청을 읽지 못했습니다." }, { status: 400 });
  }

  const isAIMode = body.inputMode === "ai-generate";
  const deckFormat = body.deckFormat ?? "presenter";
  const visualStyle = body.visualStyle ?? "professional";
  const deckRenderMode = body.deckRenderMode ?? "editable";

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
      ? "AI 이미지 덱: 깔끔 + 글자 많이(카드 그리드·작은 본문체). 제목만 크게 찍는 슬라이드 금지."
      : "편집형 PPT: imagePrompt 없이 네이티브 텍스트·카드·차트로 구성하고 실제 16:9 캔버스에 맞는 분량을 지켜라.",
    deckRenderMode === "image-deck"
      ? deckFormat === "presenter"
        ? "Presenter: 이미지에도 bullets 전부 카드/아이콘 그리드로 렌더. JSON과 동일 텍스트."
        : "Detailed: bullets 6~8개, 이미지에도 전문 렌더(작은 본문체로 밀도 확보)."
      : deckFormat === "presenter"
        ? "Presenter 편집형: 핵심 메시지와 구체적인 bullet 3~5개로 발표 가독성을 확보."
        : "Detailed 편집형: 근거가 담긴 bullet 4~6개와 chart/kpi를 필요한 곳에만 사용.",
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
    const generated = await generateStructuredText<{
      designSystem?: string;
      slides?: AISlide[];
    }>({
      provider: body.aiProvider,
      instructions:
        deckRenderMode === "image-deck"
          ? SYSTEM_PROMPT + IMAGE_DECK_SYSTEM_APPEND
          : SYSTEM_PROMPT + EDITABLE_SYSTEM_APPEND,
      input: userPrompt,
      schema: RESPONSE_SCHEMA,
      timeoutMs: 360_000,
      maxOutputBytes: Math.max(512 * 1024, maxOutputTokens * 8),
    });
    const parsed = generated.data;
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

    return NextResponse.json({
      slides,
      designSystem,
      model: generated.model,
      provider: generated.provider,
      deckRenderMode,
    });
  } catch (error) {
    const publicError = publicCliAiError(error);

    return NextResponse.json(
      { error: publicError.error, code: publicError.code },
      { status: publicError.status },
    );
  }
}
