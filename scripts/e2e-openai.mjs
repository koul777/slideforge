#!/usr/bin/env node
import { loadEnvFiles, requireEnv } from "./lib/load-env.mjs";

loadEnvFiles();
requireEnv("OPENAI_API_KEY");

const baseUrl = process.argv[2]?.replace(/\/$/, "") || "http://localhost:3000";

console.log("OpenAI E2E: 3장 슬라이드 생성 테스트...");

const payload = {
  inputMode: "ai-generate",
  title: "SlideForge E2E Smoke",
  purpose: "자동 테스트",
  tone: "minimal",
  slideCount: 3,
  content: "생성형 AI 도입, 현업 적용, 실행 로드맵",
  theme: "corporate-navy",
  font: "Pretendard",
  deckFormat: "presenter",
  visualStyle: "professional",
  generationMode: "quick",
  deckRenderMode: "editable",
  stylePrompt: "짧고 명료하게",
};

const response = await fetch(`${baseUrl}/api/generate-slides`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});

const data = await response.json();

if (!response.ok) {
  console.error("FAIL:", data.error || data.detail || response.status);
  process.exit(1);
}

const slides = data.slides || [];

if (slides.length !== 3) {
  console.error(`FAIL: expected 3 slides, got ${slides.length}`);
  process.exit(1);
}

const hasActionTitle = slides.every((slide) => slide.title && slide.title.length > 8);

if (!hasActionTitle) {
  console.error("FAIL: action titles missing");
  process.exit(1);
}

console.log(`PASS: ${slides.length} slides generated`);
slides.forEach((slide, index) => {
  console.log(`  ${index + 1}. [${slide.type}] ${slide.title}`);
});

process.exit(0);
