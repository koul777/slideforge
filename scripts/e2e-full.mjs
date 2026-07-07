#!/usr/bin/env node
/**
 * SlideForge Full E2E — 슬라이드 생성 → 이미지 → PPTX export
 * 사용: node scripts/e2e-full.mjs [baseUrl]
 */
import fs from "node:fs";
import path from "node:path";

import { loadEnvFiles, requireEnv } from "./lib/load-env.mjs";

loadEnvFiles();
requireEnv("OPENAI_API_KEY");

const baseUrl = process.argv[2]?.replace(/\/$/, "") || "http://localhost:3000";
const outDir = path.join(process.cwd(), "reports", "e2e-output");

fs.mkdirSync(outDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const log = [];

function step(name, ok, detail = "") {
  log.push({ name, ok, detail });
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
}

console.log(`SlideForge Full E2E → ${baseUrl}\n`);

// 1. Generate slides
const slidePayload = {
  inputMode: "ai-generate",
  title: "생성형 AI HR 혁신",
  purpose: "공공기관 인사담당 임원 브리핑",
  tone: "business",
  slideCount: 8,
  content: "생성형 AI 도입 배경, 현업 사례, 변화관리, 실행 로드맵",
  theme: "corporate-navy",
  font: "Pretendard",
  deckFormat: "presenter",
  visualStyle: "professional",
  generationMode: "quick",
  deckRenderMode: "editable",
  stylePrompt: "결론형 액션 타이틀, bullet 3개 이하",
};

const slideRes = await fetch(`${baseUrl}/api/generate-slides`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(slidePayload),
});

const slideData = await slideRes.json();

if (!slideRes.ok || !slideData.slides?.length) {
  step("generate-slides", false, slideData.error || slideRes.status);
  process.exit(1);
}

step("generate-slides", true, `${slideData.slides.length}장`);

const actionTitles = slideData.slides.filter((s) => s.title && s.title.length > 6);
step("action-titles", actionTitles.length >= slideData.slides.length * 0.8, `${actionTitles.length}/${slideData.slides.length}`);

const hasChart = slideData.slides.some((s) => s.type === "chart");
const hasKpi = slideData.slides.some((s) => s.type === "kpi");
step("chart-or-kpi", hasChart || hasKpi, hasChart ? "chart" : hasKpi ? "kpi" : "none");

// 2. Generate images
const imageRes = await fetch(`${baseUrl}/api/generate-images`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    slides: slideData.slides,
    visualStyle: "professional",
    theme: "corporate-navy",
    deckFormat: "presenter",
    deckRenderMode: "editable",
    deckTitle: slidePayload.title,
  }),
});

const imageData = await imageRes.json();
let finalSlides = slideData.slides;

if (imageRes.ok && imageData.slides) {
  finalSlides = imageData.slides;
  const withImages = finalSlides.filter((s) => s.imageData).length;
  step("generate-images", withImages >= 2, `${withImages}장 이미지`);
} else {
  step("generate-images", false, imageData.error || "skipped");
}

// 3. Export PPTX
const exportRes = await fetch(`${baseUrl}/api/export-pptx`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    slides: finalSlides,
    theme: "corporate-navy",
    font: "Pretendard",
    title: slidePayload.title,
    fileName: `E2E_${stamp}.pptx`,
    slideSize: "wide",
    includeNotes: true,
    embedFonts: true,
    deckRenderMode: "editable",
  }),
});

if (!exportRes.ok) {
  const err = await exportRes.text();
  step("export-pptx", false, err.slice(0, 120));
  process.exit(1);
}

const pptxBuffer = Buffer.from(await exportRes.arrayBuffer());
const pptxPath = path.join(outDir, `E2E_${stamp}.pptx`);
fs.writeFileSync(pptxPath, pptxBuffer);
step("export-pptx", pptxBuffer.length > 5000, `${(pptxBuffer.length / 1024).toFixed(1)} KB → ${pptxPath}`);

// 4. Export PDF
const pdfRes = await fetch(`${baseUrl}/api/export-pdf`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    slides: finalSlides,
    theme: "corporate-navy",
    font: "Pretendard",
    title: slidePayload.title,
    fileName: `E2E_${stamp}.pdf`,
    deckRenderMode: "editable",
  }),
});

if (pdfRes.ok) {
  const pdfBuffer = Buffer.from(await pdfRes.arrayBuffer());
  const pdfPath = path.join(outDir, `E2E_${stamp}.pdf`);
  fs.writeFileSync(pdfPath, pdfBuffer);
  step("export-pdf", pdfBuffer.length > 3000, `${(pdfBuffer.length / 1024).toFixed(1)} KB`);
} else {
  step("export-pdf", false, "failed");
}

const failed = log.filter((item) => !item.ok);

console.log(`\n${log.length - failed.length}/${log.length} passed`);

const reportPath = path.join(outDir, `report-${stamp}.json`);
fs.writeFileSync(reportPath, JSON.stringify({ baseUrl, stamp, log }, null, 2));

if (failed.length > 0) {
  process.exit(1);
}
