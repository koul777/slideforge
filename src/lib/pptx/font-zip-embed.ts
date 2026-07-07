import fs from "node:fs";
import path from "node:path";

import JSZip from "jszip";

import type { FontOption } from "@/types";

const FONT_FILES: Partial<Record<FontOption, string>> = {
  "Noto Sans KR": "NotoSansKR-Regular.otf",
  "IBM Plex Sans KR": "IBMPlexSansKR-Regular.otf",
};

const FONT_FACE: Record<FontOption, string> = {
  Pretendard: "Pretendard",
  "Noto Sans KR": "Noto Sans KR",
  "IBM Plex Sans KR": "IBM Plex Sans KR",
};

function getFontPath(fileName: string) {
  const candidates = [
    path.join(process.cwd(), "public", "fonts", fileName),
    path.join(process.cwd(), "assets", "fonts", fileName),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

/** Microsoft OOXML obfuscated font (odttf) */
function obfuscateFont(buffer: Buffer, fontName: string) {
  const key = Buffer.from(`${fontName}\0`, "utf16le");
  const output = Buffer.alloc(buffer.length);

  for (let index = 0; index < buffer.length; index += 1) {
    output[index] = buffer[index] ^ key[index % key.length];
  }

  return output;
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function nextRelId(relsXml: string) {
  const matches = [...relsXml.matchAll(/Id="rId(\d+)"/g)];
  const max = matches.reduce((acc, match) => Math.max(acc, Number(match[1]) || 0), 0);

  return max + 1;
}

export async function embedFontInPptxBuffer(
  pptxBuffer: Buffer,
  font: FontOption,
): Promise<{ buffer: Buffer; embedded: boolean; reason?: string }> {
  const fileName = FONT_FILES[font];

  if (!fileName) {
    return { buffer: pptxBuffer, embedded: false, reason: "no-font-file-mapping" };
  }

  const fontPath = getFontPath(fileName);

  if (!fontPath) {
    return { buffer: pptxBuffer, embedded: false, reason: "font-file-not-found" };
  }

  const fontFace = FONT_FACE[font];
  const rawFont = fs.readFileSync(fontPath);
  const obfuscated = obfuscateFont(rawFont, fontFace);
  const zip = await JSZip.loadAsync(pptxBuffer);

  const fontPart = "ppt/fonts/font1.odttf";
  zip.file(fontPart, obfuscated);

  const contentTypesPath = "[Content_Types].xml";
  const contentTypes = await zip.file(contentTypesPath)?.async("string");

  if (!contentTypes) {
    return { buffer: pptxBuffer, embedded: false, reason: "invalid-pptx" };
  }

  if (!contentTypes.includes("/ppt/fonts/font1.odttf")) {
    const insertBefore = "</Types>";
    const override =
      '<Override PartName="/ppt/fonts/font1.odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>';
    zip.file(contentTypesPath, contentTypes.replace(insertBefore, `${override}${insertBefore}`));
  }

  const presRelsPath = "ppt/_rels/presentation.xml.rels";
  let presRels = await zip.file(presRelsPath)?.async("string");

  if (!presRels) {
    return { buffer: pptxBuffer, embedded: false, reason: "missing-presentation-rels" };
  }

  const relId = nextRelId(presRels);
  const relTag = `<Relationship Id="rId${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/font1.odttf"/>`;

  if (!presRels.includes("fonts/font1.odttf")) {
    presRels = presRels.replace("</Relationships>", `${relTag}</Relationships>`);
    zip.file(presRelsPath, presRels);
  }

  const presentationPath = "ppt/presentation.xml";
  let presentation = await zip.file(presentationPath)?.async("string");

  if (!presentation) {
    return { buffer: pptxBuffer, embedded: false, reason: "missing-presentation-xml" };
  }

  if (!presentation.includes("embeddedFontLst")) {
    const fontList = [
      "<p:embeddedFontLst>",
      `<p:embeddedFont>`,
      `<p:font typeface="${escapeXml(fontFace)}" pitchFamily="34" charset="-127"/>`,
      `<p:regular r:id="rId${relId}"/>`,
      `</p:embeddedFont>`,
      "</p:embeddedFontLst>",
    ].join("");

    presentation = presentation.replace(
      /<p:presentation([^>]*)>/,
      `<p:presentation$1>${fontList}`,
    );
    zip.file(presentationPath, presentation);
  }

  const output = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });

  return { buffer: output, embedded: true };
}

export function getFontFilePath(font: FontOption) {
  const fileName = FONT_FILES[font];

  return fileName ? getFontPath(fileName) : null;
}
