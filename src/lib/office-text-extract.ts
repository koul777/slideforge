import JSZip from "jszip";

export type SupportedSourceFileType = "text" | "pdf" | "docx" | "pptx" | "xlsx";

export interface ExtractedSourceFile {
  fileType: SupportedSourceFileType;
  title: string;
  charCount: number;
  text: string;
  preview: string;
}

const MAX_EXTRACTED_CHARS = 80_000;

type PdfParseModule = typeof import("pdf-parse");

async function loadPdfParse(): Promise<PdfParseModule> {
  // Keep pdfjs out of the Next server bundle; static imports fail in dev with pdfjs ESM.
  const dynamicImport = new Function("moduleName", "return import(moduleName)") as (
    moduleName: string,
  ) => Promise<PdfParseModule>;

  return dynamicImport("pdf-parse");
}

function decodeXmlText(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, number: string) => String.fromCodePoint(parseInt(number, 10)));
}

function normalizeText(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[ \f\v]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

function stripXmlTags(xml: string) {
  return normalizeText(
    decodeXmlText(
      xml
        .replace(/<[^>]*(?:br|tab)[^>]*\/>/gi, "\n")
        .replace(/<\/(?:w:p|a:p|row|c|si)>/gi, "\n")
        .replace(/<[^>]+>/g, " "),
    ),
  );
}

function extractTextRuns(xml: string) {
  const matches = [...xml.matchAll(/<[^:>]*:?t\b[^>]*>([\s\S]*?)<\/[^:>]*:?t>/g)];

  if (matches.length === 0) {
    return stripXmlTags(xml);
  }

  return normalizeText(matches.map((match) => decodeXmlText(match[1])).join(" "));
}

function getExtension(fileName: string) {
  return fileName.toLowerCase().split(".").pop() ?? "";
}

function preview(text: string) {
  return text.slice(0, 600) + (text.length > 600 ? "..." : "");
}

async function extractDocx(zip: JSZip, title: string): Promise<ExtractedSourceFile> {
  const parts = await Promise.all(
    Object.entries(zip.files)
      .filter(([path]) => path === "word/document.xml" || path.startsWith("word/header") || path.startsWith("word/footer"))
      .map(async ([path, file]) => {
        const label = path.includes("header") ? "[Header]" : path.includes("footer") ? "[Footer]" : "[Document]";
        return `${label}\n${extractTextRuns(await file.async("string"))}`;
      }),
  );
  const text = normalizeText(parts.join("\n\n"));

  if (text.length < 20) {
    throw new Error("DOCX에서 읽을 수 있는 본문을 찾지 못했습니다.");
  }

  return { fileType: "docx", title, charCount: text.length, text, preview: preview(text) };
}

async function extractPptx(zip: JSZip, title: string): Promise<ExtractedSourceFile> {
  const slideEntries = Object.entries(zip.files)
    .filter(([path]) => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
    .sort(([a], [b]) => {
      const aIndex = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const bIndex = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return aIndex - bIndex;
    });
  const parts = await Promise.all(
    slideEntries.map(async ([path, file]) => {
      const slideNumber = Number(path.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return `[Slide ${slideNumber}]\n${extractTextRuns(await file.async("string"))}`;
    }),
  );
  const text = normalizeText(parts.join("\n\n"));

  if (text.length < 20) {
    throw new Error("PPTX에서 읽을 수 있는 텍스트를 찾지 못했습니다.");
  }

  return { fileType: "pptx", title, charCount: text.length, text, preview: preview(text) };
}

async function extractXlsx(zip: JSZip, title: string): Promise<ExtractedSourceFile> {
  const sharedStringsFile = zip.file("xl/sharedStrings.xml");
  const sharedStrings = sharedStringsFile
    ? [...(await sharedStringsFile.async("string")).matchAll(/<si\b[\s\S]*?<\/si>/g)].map((match) =>
        extractTextRuns(match[0]),
      )
    : [];
  const sheetEntries = Object.entries(zip.files)
    .filter(([path]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(path))
    .sort(([a], [b]) => {
      const aIndex = Number(a.match(/sheet(\d+)\.xml/i)?.[1] ?? 0);
      const bIndex = Number(b.match(/sheet(\d+)\.xml/i)?.[1] ?? 0);
      return aIndex - bIndex;
    });
  const parts = await Promise.all(
    sheetEntries.map(async ([path, file]) => {
      const sheetNumber = Number(path.match(/sheet(\d+)\.xml/i)?.[1] ?? 0);
      const xml = await file.async("string");
      const cells = [...xml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)]
        .map((match) => {
          const attrs = match[1];
          const body = match[2];
          const value = body.match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1] ?? "";
          const inline = body.match(/<is\b[\s\S]*?<\/is>/)?.[0] ?? "";

          if (attrs.includes('t="s"')) {
            return sharedStrings[Number(value)] ?? "";
          }

          if (attrs.includes('t="inlineStr"')) {
            return extractTextRuns(inline);
          }

          return decodeXmlText(value);
        })
        .map((item) => item.trim())
        .filter(Boolean);

      return `[Sheet ${sheetNumber}]\n${cells.join(" | ")}`;
    }),
  );
  const text = normalizeText(parts.join("\n\n"));

  if (text.length < 10) {
    throw new Error("XLSX에서 읽을 수 있는 셀 값을 찾지 못했습니다.");
  }

  return { fileType: "xlsx", title, charCount: text.length, text, preview: preview(text) };
}

async function extractPdf(buffer: Buffer, title: string): Promise<ExtractedSourceFile> {
  const { PDFParse } = await loadPdfParse();
  const parser = new PDFParse({ data: new Uint8Array(buffer) });

  try {
    const result = await parser.getText();
    const pageText = result.pages
      .map((page) => `[Page ${page.num}]\n${page.text}`)
      .join("\n\n");
    const text = normalizeText(pageText || result.text);

    if (text.length < 20) {
      throw new Error(
        "PDF에서 읽을 수 있는 텍스트를 찾지 못했습니다. 스캔 이미지 PDF라면 OCR 후 다시 업로드해 주세요.",
      );
    }

    return { fileType: "pdf", title, charCount: text.length, text, preview: preview(text) };
  } finally {
    await parser.destroy();
  }
}

export async function extractSourceFileText(
  buffer: Buffer,
  fileName: string,
  mimeType = "",
): Promise<ExtractedSourceFile> {
  const title = fileName.replace(/\.[^.]+$/, "").trim() || "업로드 자료";
  const extension = getExtension(fileName);

  if (
    extension === "txt" ||
    extension === "md" ||
    extension === "markdown" ||
    extension === "csv" ||
    extension === "tsv" ||
    extension === "json" ||
    extension === "srt" ||
    extension === "vtt" ||
    mimeType.startsWith("text/")
  ) {
    const text = normalizeText(buffer.toString("utf8"));

    if (text.length < 10) {
      throw new Error("파일 안에서 읽을 수 있는 텍스트를 찾지 못했습니다.");
    }

    return { fileType: "text", title, charCount: text.length, text, preview: preview(text) };
  }

  if (extension === "pdf" || mimeType === "application/pdf") {
    return extractPdf(buffer, title);
  }

  const zip = await JSZip.loadAsync(buffer);

  if (extension === "docx") {
    return extractDocx(zip, title);
  }

  if (extension === "pptx") {
    return extractPptx(zip, title);
  }

  if (extension === "xlsx") {
    return extractXlsx(zip, title);
  }

  throw new Error("지원하지 않는 파일 형식입니다. TXT, Markdown, CSV, JSON, SRT/VTT, PDF, DOCX, PPTX, XLSX를 지원합니다.");
}
