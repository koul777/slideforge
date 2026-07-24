import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import JSZip from "jszip";

const root = process.cwd();
const tmpDir = path.join(root, ".tmp");
const port = Number(process.env.SLIDEFORGE_EXPORT_SMOKE_PORT || 4395);
const baseUrl = `http://127.0.0.1:${port}`;

mkdirSync(tmpDir, { recursive: true });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createSlide(index, type, data) {
  return {
    id: `smoke-${index}`,
    slideNumber: index,
    type,
    title: data.title,
    subtitle: data.subtitle || "",
    bullets: data.bullets || [],
    notes: data.notes || "근거: 스모크 테스트 샘플 자료. 가정/리스크: 실제 발표 전 수치를 확인합니다.",
    sourceRefs: data.sourceRefs || [`Smoke fixture slide ${index}`],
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
    title: "SlideForge export smoke deck",
    subtitle: "Editable PPTX generation keeps structure, notes, and rich layouts.",
  }),
  createSlide(2, "content", {
    title: "Source-grounded cards make the deck reviewable",
    subtitle: "Each card keeps a concrete claim instead of collapsing into one dense paragraph.",
    bullets: [
      "Source import: TXT and PDF fixtures pass through the same API route",
      "Quality audit: issues point back to the slide that needs attention",
      "Pro reinforcement: one weak slide can be regenerated without resetting the deck",
      "Export check: PPTX output is opened as a ZIP and inspected for slide files",
    ],
  }),
  createSlide(3, "comparison", {
    title: "The workflow moves from one-shot generation to guided editing",
    subtitle: "Before vs After",
    bullets: [
      "Before: users regenerated the whole deck to fix one weak page",
      "Before: source files had to be pasted as raw text",
      "After: quality issues navigate to the exact slide",
      "After: PDF and Office text extraction feed the deck brief",
    ],
  }),
  createSlide(4, "kpi", {
    title: "Quality gates are visible before export",
    subtitle: "The review step turns hidden model weaknesses into concrete checks.",
    kpiCards: [
      { value: "100", label: "Build score", description: "Typecheck and production build pass" },
      { value: "2", label: "File fixtures", description: "TXT and PDF upload route coverage" },
      { value: "1", label: "Slide loop", description: "Selected-slide reinforcement action" },
    ],
  }),
  createSlide(5, "chart", {
    title: "Export coverage now checks more than the home page",
    subtitle: "A small local smoke catches route-level PPTX regressions.",
    chart: {
      chartType: "bar",
      labels: ["Build", "Extract", "Export"],
      values: [100, 100, 100],
    },
  }),
  createSlide(6, "summary", {
    title: "The deck can be created, reviewed, saved, and exported",
    subtitle: "Remaining work should focus on OCR and rendered-image readability scoring.",
    bullets: [
      "Start fresh with 새 PPT, then save/load the project JSON",
      "Import source files instead of manually pasting every document",
      "Use the quality panel to target weak slides",
      "Export an editable PPTX with notes intact",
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

  const response = await fetch(`${baseUrl}/api/export-pptx`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slides,
      theme: "clean-white",
      font: "Pretendard",
      title: "SlideForge Export Smoke",
      slideSize: "wide",
      includeNotes: true,
      embedFonts: false,
      deckRenderMode: "editable",
    }),
  });
  const bytes = Buffer.from(await response.arrayBuffer());

  if (!response.ok) {
    throw new Error(`PPTX export failed with ${response.status}: ${bytes.toString("utf8", 0, 500)}`);
  }

  if (bytes.length < 5000 || bytes.subarray(0, 2).toString() !== "PK") {
    throw new Error(`PPTX payload looks invalid: ${bytes.length} bytes`);
  }

  const outputPath = path.join(tmpDir, "export-smoke.pptx");
  writeFileSync(outputPath, bytes);

  const zip = await JSZip.loadAsync(bytes);
  const slideFiles = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
  const noteFiles = Object.keys(zip.files).filter((name) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name));

  if (slideFiles.length !== slides.length) {
    throw new Error(`Expected ${slides.length} slide XML files, found ${slideFiles.length}`);
  }

  if (noteFiles.length === 0) {
    throw new Error("Expected speaker notes XML files in exported PPTX");
  }

  const firstNotes = await zip.file(noteFiles[0])?.async("string");

  if (!firstNotes?.includes("Source refs")) {
    throw new Error("Expected sourceRefs to be included in speaker notes XML");
  }

  const contentSlideXml = await zip.file("ppt/slides/slide2.xml")?.async("string");
  const textSizes = [...(contentSlideXml ?? "").matchAll(/sz="(\d+)"/g)].map((match) => Number(match[1]));
  const readableBodySizes = textSizes.filter((size) => size >= 1400 && size < 2000);

  if (readableBodySizes.length < 4) {
    throw new Error("Expected content card body text to include readable 14pt+ sizing in slide2 XML");
  }

  const invalidResponse = await fetch(`${baseUrl}/api/export-pptx`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slides: [
        {
          ...slides[0],
          sourceRefs: Array.from({ length: 13 }, (_, index) => `oversized source ref ${index}`),
        },
      ],
      theme: "clean-white",
      font: "Pretendard",
      title: "Invalid Source Refs",
      slideSize: "wide",
      includeNotes: true,
      embedFonts: false,
      deckRenderMode: "editable",
    }),
  });

  if (invalidResponse.status !== 400) {
    throw new Error(`Expected invalid sourceRefs request to return 400, got ${invalidResponse.status}`);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        endpoint: "/api/export-pptx",
        bytes: bytes.length,
        outputPath,
        slideFiles: slideFiles.length,
        noteFiles: noteFiles.length,
        readableBodySizes: readableBodySizes.length,
        invalidSourceRefsStatus: invalidResponse.status,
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
