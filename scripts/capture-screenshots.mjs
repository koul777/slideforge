import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "../docs/screenshots");
const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";

async function shot(page, name) {
  await page.screenshot({
    path: path.join(outDir, name),
    fullPage: true,
  });
  console.log("saved", name);
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto(baseURL);
  await page.waitForTimeout(800);
  await shot(page, "01-step1-ai-mode.png");

  await page.getByRole("button", { name: /직접 텍스트 입력/ }).click();
  await page.waitForTimeout(400);
  await shot(page, "02-step1-direct-text.png");

  await page.getByRole("button", { name: /AI 생성 모드/ }).click();
  await page.getByLabel("프레젠테이션 주제").fill("공공기관 HR에 생성형 AI를 도입하는 실행 전략");
  await page.getByLabel("대상 · 목적").fill("공공기관 인사담당자 대상, 도입 로드맵과 변화관리 포인트를 공유하는 30분 브리핑");
  await page.getByRole("button", { name: "다음 단계" }).click();
  await page.waitForTimeout(600);
  await shot(page, "03-step2-content.png");

  await page.getByRole("button", { name: "다음 단계" }).click();
  await page.waitForTimeout(600);
  await shot(page, "04-step3-studio-empty.png");

  const mockState = {
    state: {
      currentStep: 3,
      inputMode: "ai-generate",
      title: "공공기관 HR에 생성형 AI를 도입하는 실행 전략",
      purpose: "공공기관 인사담당자 대상 브리핑",
      tone: "business",
      slideCount: 8,
      content: "",
      sourceUrl: "",
      theme: "corporate-navy",
      brandPresetId: null,
      font: "Pretendard",
      deckFormat: "presenter",
      visualStyle: "professional",
      generationMode: "quick",
      deckRenderMode: "image-deck",
      stylePrompt: "Primary #0B1426, Accent #C9A227, Pretendard, flat vector",
      outline: [],
      outlineApproved: false,
      selectedSlideIndex: 1,
      slides: [
        {
          id: "slide-demo-1",
          slideNumber: 1,
          type: "title",
          title: "공공 HR은 사람이 아니라 시간이 부족하다",
          subtitle: "생성형 AI 도입 실행 브리핑",
          bullets: [],
          notes: "표지 슬라이드입니다.",
          imagePrompt:
            "DESIGN: Navy keynote opener. Render this Korean text exactly: 공공 HR은 사람이 아니라 시간이 부족하다",
        },
        {
          id: "slide-demo-2",
          slideNumber: 2,
          type: "content",
          title: "반복 업무가 전략 HR 시간을 잠식하고 있다",
          subtitle: "현장 인사팀의 업무 구조 진단",
          bullets: [
            "채용 공고·서류 검토에 주당 12시간 이상 소요",
            "교육 이력·자격 관리가 엑셀과 메일에 분산",
            "정책 변경 시 안내 문안 작성 부담이 반복적으로 발생",
          ],
          notes: "현황 진단 파트",
          imagePrompt:
            "DESIGN: Two-column content slide with frosted cards. Render Korean bullets exactly.",
        },
      ],
    },
    version: 0,
  };

  await page.evaluate((payload) => {
    localStorage.setItem("slideforge-wizard-v3", JSON.stringify(payload));
  }, mockState);
  await page.reload();
  await page.waitForTimeout(1000);
  await shot(page, "05-step3-studio-prompts.png");

  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
