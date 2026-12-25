import { spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";

const root = process.cwd();
const tmpDir = path.join(root, ".tmp");
const port = Number(process.env.SLIDEFORGE_PREVIEW_SMOKE_PORT || 4397);
const baseUrl = `http://127.0.0.1:${port}`;

mkdirSync(tmpDir, { recursive: true });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(child) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(`Dev server exited before it was ready with code ${child.exitCode}`);
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      const response = await fetch(baseUrl, { signal: controller.signal });
      clearTimeout(timeout);

      if (response.ok) {
        return;
      }
    } catch {
      await sleep(1000);
    }
  }

  throw new Error(`Dev server did not become ready at ${baseUrl}`);
}

function stopServer(child) {
  if (!child.pid || child.killed) {
    return;
  }

  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }

  child.stdout.destroy();
  child.stderr.destroy();
}

const state = {
  currentStep: 3,
  aiProvider: "codex",
  inputMode: "direct-text",
  title: "공공서비스 AX 실행 전략",
  purpose: "공공기관 임원 브리핑",
  tone: "business",
  slideCount: 5,
  content: "공공서비스 AX 전환 교육과 거버넌스 전략",
  sourceUrl: "",
  theme: "corporate-navy",
  brandPresetId: null,
  font: "Pretendard",
  deckFormat: "presenter",
  visualStyle: "professional",
  generationMode: "guide",
  deckRenderMode: "editable",
  stylePrompt: "",
  outline: [],
  outlineApproved: true,
  slides: [
    {
      id: "preview-smoke-content",
      slideNumber: 1,
      type: "content",
      title: "사람을 성장시키는 AX가 공공서비스의 지속가능성을 높인다",
      subtitle: "직원 교육은 인간의 AI 협업 역량과 책임 있는 실행 인프라가 함께 설계되어야 합니다.",
      bullets: [
        "공공기관 AX는 기술 도입과 기존 인력의 재교육·전환교육을 하나의 변화관리 과제로 추진해야 합니다.",
        "교육과정은 디지털 스킬, 소프트 스킬, 메타 스킬을 균형 있게 연결해 판단과 실행 역량을 강화해야 합니다.",
        "프로젝트 기반 학습과 AI 피드백 환경을 활용해 러닝 루프가 반복되는 평생학습 체계를 구축해야 합니다.",
        "디지털 접근성과 AI 활용 격차를 줄여 직급·세대·지역·취약성에 관계없이 맞춤형 학습 기회를 제공해야 합니다.",
      ],
      notes: "근거: 입력 원문 자료의 AX 교육 전략 항목을 기준으로 구성했습니다.",
      sourceRefs: ["preview smoke fixture"],
    },
  ],
  selectedSlideIndex: 0,
};

const command = process.platform === "win32" ? "cmd.exe" : "npm";
const args =
  process.platform === "win32"
    ? ["/d", "/s", "/c", `npm.cmd run dev -- -p ${port}`]
    : ["run", "dev", "--", "-p", String(port)];
const child = spawn(command, args, {
  cwd: root,
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  stdio: ["ignore", "pipe", "pipe"],
  windowsHide: true,
});

let stdout = "";
let stderr = "";
child.stdout.on("data", (chunk) => {
  stdout += chunk.toString();
});
child.stderr.on("data", (chunk) => {
  stderr += chunk.toString();
});

let browser;

try {
  await waitForServer(child);

  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

  await page.addInitScript((storedState) => {
    window.sessionStorage.setItem(
      "slideforge-wizard-v3",
      JSON.stringify({ state: storedState, version: 0 }),
    );
  }, state);

  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
  const preview = page.locator("[data-slide-theme]").last();
  await preview.getByText("사람을 성장시키는 AX", { exact: false }).first().waitFor({ timeout: 15_000 });

  const bodyLocator = preview.getByText("공공기관 AX는 기술 도입", { exact: false }).first();
  const titleLocator = preview.getByText("사람을 성장시키는 AX", { exact: false }).first();
  const bodyFontSize = await bodyLocator.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  const titleFontSize = await titleLocator.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));

  if (bodyFontSize < 15) {
    throw new Error(`Expected card body font-size >= 15px, got ${bodyFontSize}px`);
  }

  if (titleFontSize < 28) {
    throw new Error(`Expected slide title font-size >= 28px, got ${titleFontSize}px`);
  }

  const outputPath = path.join(tmpDir, "preview-smoke.png");
  await preview.screenshot({ path: outputPath });
  await browser.close();
  browser = undefined;

  console.log(
    JSON.stringify(
      {
        ok: true,
        outputPath,
        bodyFontSize,
        titleFontSize,
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);

  if (stdout.trim()) {
    console.error("--- dev stdout ---");
    console.error(stdout.slice(-12000));
  }

  if (stderr.trim()) {
    console.error("--- dev stderr ---");
    console.error(stderr.slice(-12000));
  }

  process.exitCode = 1;
} finally {
  if (browser) {
    await browser.close().catch(() => undefined);
  }

  stopServer(child);
}
