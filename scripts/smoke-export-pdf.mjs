import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { PDFDocument } from "pdf-lib";

const root = process.cwd();
const tmpDir = path.join(root, ".tmp");
const port = Number(process.env.SLIDEFORGE_PDF_SMOKE_PORT || 4396);
const baseUrl = `http://127.0.0.1:${port}`;

mkdirSync(tmpDir, { recursive: true });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createSlide(index, type, data) {
  return {
    id: `pdf-smoke-${index}`,
    slideNumber: index,
    type,
    title: data.title,
    subtitle: data.subtitle || "",
    bullets: data.bullets || [],
    notes: data.notes || "근거: 입력 원문 자료를 기준으로 구성했습니다. 가정/리스크: 실제 발표 전 최신 수치를 확인합니다.",
    sourceRefs: data.sourceRefs || [`PDF smoke fixture slide ${index}`],
    chart: data.chart,
    kpiCards: data.kpiCards,
  };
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

const slides = [
  createSlide(1, "title", {
    title: "공공서비스 AX 실행 전략",
    subtitle: "한글 텍스트와 발표자 노트를 PDF로 안정적으로 내보냅니다.",
  }),
  createSlide(2, "content", {
    title: "한글 카드 본문은 PDF에서도 깨지지 않아야 합니다",
    subtitle: "기본 Helvetica 대신 한글 폰트를 임베드해 실제 공유 파일을 검증합니다.",
    bullets: [
      "새 PPT: 기존 작업과 분리해 깨끗한 덱을 시작합니다.",
      "저장/불러오기: 프로젝트 JSON으로 다음 세션에서 이어서 편집합니다.",
      "품질 체크: 약한 슬라이드를 찾아 선택 슬라이드만 보강합니다.",
      "근거 힌트: 발표자 노트와 PDF에 sourceRefs를 함께 남깁니다.",
    ],
  }),
  createSlide(3, "summary", {
    title: "내보내기 품질은 자동 스모크로 계속 지킵니다",
    subtitle: "PPTX와 PDF 모두 실제 API를 통과해야 합니다.",
    bullets: [
      "PDF 헤더와 바이트 크기를 확인합니다.",
      "pdf-lib로 다시 열어 페이지 수를 검증합니다.",
      "잘못된 sourceRefs 요청은 400으로 거절합니다.",
    ],
  }),
];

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

try {
  await waitForServer(child);

  const payload = {
    slides,
    theme: "clean-white",
    font: "Pretendard",
    title: "SlideForge PDF Smoke",
    slideSize: "wide",
    includeNotes: true,
    deckRenderMode: "editable",
  };

  const response = await fetch(`${baseUrl}/api/export-pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const bytes = Buffer.from(await response.arrayBuffer());

  if (!response.ok) {
    throw new Error(`PDF export failed with ${response.status}: ${bytes.toString("utf8", 0, 500)}`);
  }

  const disposition = response.headers.get("content-disposition") ?? "";

  if (!disposition.includes(".pdf") || disposition.includes(".pdf.pdf")) {
    throw new Error(`Unexpected PDF content-disposition: ${disposition}`);
  }

  if (bytes.length < 2500 || bytes.subarray(0, 4).toString() !== "%PDF") {
    throw new Error(`PDF payload looks invalid: ${bytes.length} bytes`);
  }

  const pdf = await PDFDocument.load(bytes);

  if (pdf.getPageCount() !== slides.length) {
    throw new Error(`Expected ${slides.length} PDF pages, found ${pdf.getPageCount()}`);
  }

  const invalidResponse = await fetch(`${baseUrl}/api/export-pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      slides: [
        {
          ...slides[0],
          sourceRefs: Array.from({ length: 13 }, (_, index) => `oversized source ref ${index}`),
        },
      ],
    }),
  });

  if (invalidResponse.status !== 400) {
    throw new Error(`Expected invalid sourceRefs request to return 400, got ${invalidResponse.status}`);
  }

  const outputPath = path.join(tmpDir, "export-smoke.pdf");
  writeFileSync(outputPath, bytes);

  console.log(
    JSON.stringify(
      {
        ok: true,
        endpoint: "/api/export-pdf",
        bytes: bytes.length,
        outputPath,
        pages: pdf.getPageCount(),
        invalidSourceRefsStatus: invalidResponse.status,
        contentDisposition: disposition,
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
  stopServer(child);
}
