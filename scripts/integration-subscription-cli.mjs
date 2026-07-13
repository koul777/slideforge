#!/usr/bin/env node

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const baseUrl = process.argv[2]?.replace(/\/$/, "") || "http://127.0.0.1:3000";
const provider = process.argv[3] || "claude-code";

async function readJson(response) {
  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`JSON이 아닌 응답을 받았습니다 (${response.status}).`);
  }
}

const statusResponse = await fetch(`${baseUrl}/api/ai-auth/status`);
const status = await readJson(statusResponse);

if (!statusResponse.ok || !status.providers?.[provider]?.authenticated) {
  throw new Error(`${provider} 구독 로그인이 확인되지 않았습니다.`);
}

const title = "90일 AI 업무 혁신 실행안";
const generationResponse = await fetch(`${baseUrl}/api/generate-slides`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    aiProvider: provider,
    inputMode: "ai-generate",
    title,
    purpose: "경영진이 90일 파일럿의 범위와 책임자를 결정할 수 있는 실행 제안",
    tone: "business",
    slideCount: 5,
    content:
      "일반적인 실행 원칙만 사용하고 확인되지 않은 통계, 기관명, 연도는 만들지 않는다. 현황, 우선순위, 90일 로드맵, 운영 원칙, 의사결정 요청을 다룬다.",
    theme: "modern-dark",
    font: "Pretendard",
    deckFormat: "presenter",
    visualStyle: "professional",
    generationMode: "quick",
    deckRenderMode: "editable",
    stylePrompt:
      "현대적인 에디토리얼 스타일. 강한 액션 타이틀, 넉넉한 여백, 카드·차트·KPI를 내용에 맞게 섞고 반복 레이아웃을 피한다.",
  }),
});
const generated = await readJson(generationResponse);

if (!generationResponse.ok) {
  throw new Error(generated.error || `슬라이드 생성 실패 (${generationResponse.status})`);
}

if (!Array.isArray(generated.slides) || generated.slides.length !== 5) {
  throw new Error("생성된 슬라이드 수가 5장이 아닙니다.");
}

if (
  generated.slides.some(
    (slide) =>
      typeof slide.title !== "string" ||
      !Array.isArray(slide.bullets) ||
      slide.imageData ||
      slide.imagePrompt?.trim(),
  )
) {
  throw new Error("편집형 슬라이드 계약을 만족하지 못했습니다.");
}

const exportResponse = await fetch(`${baseUrl}/api/export-pptx`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    slides: generated.slides,
    theme: "modern-dark",
    font: "Pretendard",
    title,
    fileName: "slideforge-subscription-integration.pptx",
    includeNotes: true,
    deckRenderMode: "editable",
  }),
});

if (!exportResponse.ok) {
  const error = await readJson(exportResponse);
  throw new Error(error.error || `PPTX 내보내기 실패 (${exportResponse.status})`);
}

const outputDirectory = join(process.cwd(), ".tmp");
const pptxPath = join(outputDirectory, "slideforge-subscription-integration.pptx");
const jsonPath = join(outputDirectory, "slideforge-subscription-integration.json");
const pptx = Buffer.from(await exportResponse.arrayBuffer());

if (pptx.length < 10_000 || pptx.subarray(0, 2).toString("ascii") !== "PK") {
  throw new Error("생성된 PPTX 파일이 올바른 ZIP 기반 Office 문서가 아닙니다.");
}

await mkdir(outputDirectory, { recursive: true });
await writeFile(pptxPath, pptx);
await writeFile(
  jsonPath,
  `${JSON.stringify(
    {
      provider: generated.provider,
      model: generated.model,
      deckRenderMode: generated.deckRenderMode,
      slides: generated.slides,
    },
    null,
    2,
  )}\n`,
  "utf8",
);

console.log(
  `PASS ${provider}: ${generated.slides.length} slides, ${pptx.length} byte PPTX`,
);
