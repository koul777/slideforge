// 시험용 Office 파일을 메모리에서 만든다. 실제 문서는 쓰지 않는다.
import JSZip from "jszip";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const A = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** paragraphs: 문자열 또는 run 배열, {table: string[][]} */
export async function docx(paragraphs) {
  const para = (runs) => `<w:p>${(Array.isArray(runs) ? runs : [runs]).map((run) => `<w:r><w:t xml:space="preserve">${esc(run)}</w:t></w:r>`).join("")}</w:p>`;
  const body = paragraphs
    .map((item) => (item.table
      ? `<w:tbl>${item.table.map((row) => `<w:tr>${row.map((cell) => `<w:tc>${para(cell)}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`
      : para(item)))
    .join("");
  const zip = new JSZip();
  zip.file("[Content_Types].xml", "<Types/>");
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>`);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

export async function xlsx(sheets) {
  const strings = [];
  const shared = (value) => {
    const at = strings.indexOf(value);
    return at >= 0 ? at : strings.push(value) - 1;
  };
  const zip = new JSZip();
  zip.file("[Content_Types].xml", "<Types/>");
  sheets.forEach((sheet, index) => {
    const rows = sheet.rows
      .map((row, r) => `<row r="${r + 1}">${row
        .map((cell, c) => {
          const ref = `${String.fromCharCode(65 + c)}${r + 1}`;
          if (cell === null) return "";
          return typeof cell === "number" ? `<c r="${ref}"><v>${cell}</v></c>` : `<c r="${ref}" t="s"><v>${shared(cell)}</v></c>`;
        })
        .join("")}</row>`)
      .join("");
    zip.file(`xl/worksheets/sheet${index + 1}.xml`, `<worksheet><sheetData>${rows}</sheetData></worksheet>`);
  });
  zip.file("xl/workbook.xml", `<workbook xmlns:r="r"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<Relationships>${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="x/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`);
  zip.file("xl/sharedStrings.xml", `<sst>${strings.map((s) => `<si><t>${esc(s)}</t></si>`).join("")}</sst>`);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

/** order: 발표 순서대로 적은 슬라이드 파일 번호 */
export async function pptx(slides, order) {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", "<Types/>");
  slides.forEach((paragraphs, index) => {
    zip.file(`ppt/slides/slide${index + 1}.xml`, `<p:sld ${A}><p:cSld><p:spTree>${paragraphs
      .map((runs) => `<p:sp><p:txBody><a:p>${(Array.isArray(runs) ? runs : [runs]).map((run) => `<a:r><a:t>${esc(run)}</a:t></a:r>`).join("")}</a:p></p:txBody></p:sp>`)
      .join("")}</p:spTree></p:cSld></p:sld>`);
  });
  zip.file("ppt/presentation.xml", `<p:presentation ${A}><p:sldIdLst>${order.map((n, i) => `<p:sldId id="${256 + i}" r:id="rId${n}"/>`).join("")}</p:sldIdLst></p:presentation>`);
  zip.file("ppt/_rels/presentation.xml.rels", `<Relationships>${slides.map((_, i) => `<Relationship Id="rId${i + 1}" Type="x/slide" Target="slides/slide${i + 1}.xml"/>`).join("")}</Relationships>`);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

/** 압축을 풀면 megabytes MB가 되는 docx */
export async function zipBomb(megabytes) {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", "<Types/>");
  zip.file("word/document.xml", Buffer.alloc(megabytes * 1024 * 1024, 0x20));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 9 } });
}

/** 가짜 항목 수가 매우 많은 zip */
export async function manyEntries(count) {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", "<Types/>");
  zip.file("word/document.xml", `<w:document ${W}><w:body><w:p><w:r><w:t>본문이 들어 있는 정상 문서처럼 보이는 파일</w:t></w:r></w:p></w:body></w:document>`);
  for (let i = 0; i < count; i += 1) zip.file(`word/header${i}.xml`, `<w:hdr ${W}><w:p><w:r><w:t>머리글 ${i}</w:t></w:r></w:p></w:hdr>`);
  return zip.generateAsync({ type: "nodebuffer" });
}
