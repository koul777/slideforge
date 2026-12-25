import { readDocumentText } from "@/lib/office-xml";
import { readPdfText } from "@/lib/pdf-text";
import { openOfficeZip, UploadedFileError } from "@/lib/safe-zip";
import { readOrderedParts, readSpreadsheetText } from "@/lib/spreadsheet-text";

export type SupportedSourceFileType = "text" | "pdf" | "docx" | "pptx" | "xlsx";

export interface ExtractedSourceFile {
  fileType: SupportedSourceFileType;
  title: string;
  charCount: number;
  text: string;
  preview: string;
  /** 길어서 뒷부분을 뺐을 때만 있다. 자르기 전 전체 글자 수. */
  fullCharCount?: number;
}

const MAX_EXTRACTED_CHARS = 80_000;
const textExtensions = new Set(["txt", "md", "markdown", "csv", "tsv", "json", "srt", "vtt"]);

function normalizeText(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\f\v\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function result(
  fileType: SupportedSourceFileType,
  title: string,
  rawText: string,
  minimumLength: number,
  emptyMessage: string,
): ExtractedSourceFile {
  const full = normalizeText(rawText);

  if (full.replace(/^\[(?:Document|Header|Footer|Slide \d+|Page \d+)\]$/gm, "").trim().length < minimumLength) {
    throw new UploadedFileError(emptyMessage);
  }

  const text = full.slice(0, MAX_EXTRACTED_CHARS);

  return {
    fileType,
    title,
    charCount: text.length,
    text,
    preview: text.slice(0, 600) + (text.length > 600 ? "..." : ""),
    ...(full.length > text.length ? { fullCharCount: full.length } : {}),
  };
}

/** UTF-8이 아니면 엑셀이 한글 CSV를 저장할 때 쓰는 CP949로 읽는다. */
function decodeTextFile(buffer: Buffer) {
  if (buffer[0] === 0xff && buffer[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(buffer);
  }

  if (buffer[0] === 0xfe && buffer[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(buffer);
  }

  if (buffer.includes(0)) {
    throw new UploadedFileError("글로 된 파일이 아닙니다. 확장자와 실제 형식이 같은지 확인해 주세요.");
  }

  const utf8 = new TextDecoder("utf-8").decode(buffer);
  const broken = (text: string) => text.split("\ufffd").length - 1;

  if (broken(utf8) === 0) {
    return utf8;
  }

  const cp949 = new TextDecoder("euc-kr").decode(buffer);
  return broken(cp949) < broken(utf8) ? cp949 : utf8;
}

async function extractDocx(buffer: Buffer, title: string) {
  const zip = await openOfficeZip(buffer, "DOCX");
  const parts: string[] = [];

  // 길어서 잘릴 때 본문이 먼저 남도록 머리글과 바닥글은 뒤에 둔다.
  for (const [label, pattern] of [
    ["[Document]", /^word\/document\.xml$/],
    ["[Header]", /^word\/header\d*\.xml$/],
    ["[Footer]", /^word\/footer\d*\.xml$/],
  ] as const) {
    for (const path of zip.paths.filter((item) => pattern.test(item))) {
      const text = readDocumentText((await zip.text(path)) ?? "").trim();
      if (text) parts.push(`${label}\n${text}`);
    }
  }

  return result("docx", title, parts.join("\n\n"), 10, "DOCX에서 읽을 수 있는 본문을 찾지 못했습니다.");
}

async function extractPptx(buffer: Buffer, title: string) {
  const zip = await openOfficeZip(buffer, "PPTX");
  const { parts } = await readOrderedParts(zip, {
    index: "ppt/presentation.xml",
    item: "sldId",
    pattern: /^ppt\/slides\/slide\d+\.xml$/i,
  });
  const slides: string[] = [];

  for (const [index, part] of parts.entries()) {
    slides.push(`[Slide ${index + 1}]\n${readDocumentText((await zip.text(part.path)) ?? "").trim()}`);
  }

  return result("pptx", title, slides.join("\n\n"), 10, "PPTX에서 읽을 수 있는 텍스트를 찾지 못했습니다.");
}

async function extractXlsx(buffer: Buffer, title: string) {
  const text = await readSpreadsheetText(await openOfficeZip(buffer, "XLSX"));
  return result("xlsx", title, text, 10, "XLSX에서 읽을 수 있는 셀 값을 찾지 못했습니다.");
}

async function extractPdf(buffer: Buffer, title: string) {
  return result(
    "pdf",
    title,
    await readPdfText(buffer),
    10,
    "PDF에서 읽을 수 있는 텍스트를 찾지 못했습니다. 스캔 이미지 PDF라면 OCR 후 다시 업로드해 주세요.",
  );
}

export async function extractSourceFileText(
  buffer: Buffer,
  fileName: string,
  mimeType = "",
): Promise<ExtractedSourceFile> {
  const title = fileName.replace(/\.[^.]+$/, "").trim() || "업로드 자료";
  const extension = fileName.toLowerCase().split(".").pop() ?? "";

  if (textExtensions.has(extension) || mimeType.startsWith("text/")) {
    const decoded = decodeTextFile(buffer);
    // 탭으로 나눈 표는 칸이 붙어 버리지 않게 구분 기호를 남긴다.
    const text = extension === "tsv" ? decoded.replace(/\t/g, " | ") : decoded;
    return result("text", title, text, 10, "파일 안에서 읽을 수 있는 텍스트를 찾지 못했습니다.");
  }

  if (extension === "pdf" || mimeType === "application/pdf") return extractPdf(buffer, title);
  if (extension === "docx") return extractDocx(buffer, title);
  if (extension === "pptx") return extractPptx(buffer, title);
  if (extension === "xlsx") return extractXlsx(buffer, title);

  throw new UploadedFileError(
    "지원하지 않는 파일 형식입니다. TXT, Markdown, CSV, JSON, SRT/VTT, PDF, DOCX, PPTX, XLSX를 지원합니다.",
  );
}
