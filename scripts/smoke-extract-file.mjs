import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import JSZip from "jszip";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const root = process.cwd();
const tmpDir = path.join(root, ".tmp");
const port = Number(process.env.SLIDEFORGE_SMOKE_PORT || 4391);
const baseUrl = `http://127.0.0.1:${port}`;

mkdirSync(tmpDir, { recursive: true });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer() {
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

async function createPdfFixture() {
  const outputPath = path.join(tmpDir, "pdf-extract-smoke.pdf");
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  page.drawText("SlideForge PDF extraction smoke test", {
    x: 72,
    y: 720,
    size: 18,
    font,
    color: rgb(0, 0, 0),
  });
  page.drawText("Public sector AI training needs evidence, workflow, and action items.", {
    x: 72,
    y: 680,
    size: 12,
    font,
  });
  page.drawText("Action item: build a guide-mode deck with source-grounded notes.", {
    x: 72,
    y: 660,
    size: 12,
    font,
  });

  writeFileSync(outputPath, await pdf.save());
  return outputPath;
}

async function createZipFixture(entries) {
  const zip = new JSZip();

  for (const [name, content] of Object.entries(entries)) {
    zip.file(name, content);
  }

  return Buffer.from(await zip.generateAsync({ type: "uint8array" }));
}

async function postFile({ fileName, contentType, bytes }) {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: contentType }), fileName);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);

  const response = await fetch(`${baseUrl}/api/extract-file`, {
    method: "POST",
    body: form,
    signal: controller.signal,
  });
  const bodyText = await response.text();
  clearTimeout(timeout);
  let body;

  try {
    body = JSON.parse(bodyText);
  } catch {
    throw new Error(
      `Expected JSON from /api/extract-file, got ${response.status} ${response.headers.get(
        "content-type",
      )}: ${bodyText.slice(0, 500)}`,
    );
  }

  if (!response.ok) {
    throw new Error(`File extraction failed for ${fileName}: ${body.error || bodyText}`);
  }

  return body;
}

function stopServer(child) {
  if (!child.pid || child.killed) {
    return;
  }

  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    child.stdout.destroy();
    child.stderr.destroy();
    return;
  }

  child.kill("SIGTERM");
  child.stdout.destroy();
  child.stderr.destroy();
}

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
  await waitForServer();

  const textResult = await postFile({
    fileName: "source-notes.txt",
    contentType: "text/plain",
    bytes: Buffer.from(
      "SlideForge source extraction smoke test\nEvidence-based presentation notes should survive import.",
      "utf8",
    ),
  });

  const pdfPath = await createPdfFixture();
  const pdfResult = await postFile({
    fileName: path.basename(pdfPath),
    contentType: "application/pdf",
    bytes: readFileSync(pdfPath),
  });
  const docxResult = await postFile({
    fileName: "source-doc.docx",
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    bytes: await createZipFixture({
      "word/document.xml":
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>DOCX evidence keeps imported narrative context for SlideForge.</w:t></w:r></w:p></w:body></w:document>',
    }),
  });
  const pptxResult = await postFile({
    fileName: "source-deck.pptx",
    contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    bytes: await createZipFixture({
      "ppt/slides/slide1.xml":
        '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>PPTX source slide text should survive import.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>',
    }),
  });
  const xlsxResult = await postFile({
    fileName: "source-table.xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    bytes: await createZipFixture({
      "xl/worksheets/sheet1.xml":
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row><c t="inlineStr"><is><t>XLSX metric evidence</t></is></c><c><v>42</v></c></row></sheetData></worksheet>',
    }),
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        endpoint: "/api/extract-file",
        text: {
          fileType: textResult.fileType,
          charCount: textResult.charCount,
          preview: textResult.preview?.slice(0, 120),
        },
        pdf: {
          fileType: pdfResult.fileType,
          charCount: pdfResult.charCount,
          preview: pdfResult.preview?.slice(0, 160),
        },
        docx: {
          fileType: docxResult.fileType,
          charCount: docxResult.charCount,
          preview: docxResult.preview?.slice(0, 120),
        },
        pptx: {
          fileType: pptxResult.fileType,
          charCount: pptxResult.charCount,
          preview: pptxResult.preview?.slice(0, 120),
        },
        xlsx: {
          fileType: xlsxResult.fileType,
          charCount: xlsxResult.charCount,
          preview: xlsxResult.preview?.slice(0, 120),
        },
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

  if (!existsSync(path.join(tmpDir, "pdf-extract-smoke.pdf"))) {
    process.exitCode = 1;
  }
}
