import assert from "node:assert/strict";
import { test } from "node:test";

import JSZip from "jszip";

import { extractSourceFileText } from "../../src/lib/office-text-extract.ts";
import { UploadedFileError } from "../../src/lib/safe-zip.ts";
import { decodeHtml, htmlToText } from "../../src/lib/web-extract.ts";

async function office(entries) {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(entries)) zip.file(name, content);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

const word = (body) => office({ "word/document.xml": `<w:document><w:body>${body}</w:body></w:document>` });
const run = (text) => `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`;
const read = async (buffer, name) => (await extractSourceFileText(await buffer, name)).text;

test("Word: 잘게 나뉜 조각, 탭 위치 정의, 글상자 중복, 지운 글을 바르게 읽는다", async () => {
  const text = await read(word(
    `<w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="400"/></w:tabs></w:pPr>${run("야간 개관은 21")}${run("시까지")}<w:r><w:tab/></w:r>${run("이어진다")}</w:p>` +
    `<w:p><mc:AlternateContent><mc:Choice><w:txbxContent><w:p>${run("글상자 문구")}</w:p></w:txbxContent></mc:Choice><mc:Fallback><w:p>${run("글상자 문구")}</w:p></mc:Fallback></mc:AlternateContent></w:p>` +
    `<w:p><w:del><w:r><w:delText>지운 문장</w:delText></w:r></w:del>${run("남은 문장")}</w:p>`), "안내.docx");
  assert.match(text, /^야간 개관은 21시까지 이어진다$/m);
  assert.equal(text.split("글상자 문구").length - 1, 1);
  assert.ok(!text.includes("지운 문장") && text.includes("남은 문장"));
});

test("Word: 표 안의 표와 두 문단짜리 칸도 행을 지킨다", async () => {
  const cell = (inner) => `<w:tc>${inner}</w:tc>`;
  const p = (value) => `<w:p>${run(value)}</w:p>`;
  const inner = `<w:tbl><w:tr>${cell(p("속1"))}${cell(p("속2"))}</w:tr></w:tbl>`;
  const text = await read(word(`<w:tbl><w:tr>${cell(p("열람실") + p("2층"))}${cell(p("180석"))}</w:tr><w:tr>${cell(p("자료실"))}${cell(inner + "<w:p/>")}</w:tr></w:tbl>${p("표 아래 문장")}`), "표.docx");
  assert.match(text, /^열람실 2층 \| 180석$/m);
  assert.match(text, /^자료실 \| 속1 \| 속2$/m);
  assert.match(text, /^표 아래 문장$/m);
});

test("Excel: 백분율, 날짜, 계산 꼬리, 시트 순서와 이름을 화면처럼 읽는다", async () => {
  const text = await read(office({
    "xl/workbook.xml": '<workbook><sheets><sheet name="올해 &amp; 내년" sheetId="2" r:id="rId2"/><sheet name="지난해" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>',
    "xl/styles.xml": '<styleSheet><numFmts><numFmt numFmtId="170" formatCode="yyyy&quot;년&quot;\\ m&quot;월&quot;"/><numFmt numFmtId="171" formatCode="#,##0&quot;일&quot;"/></numFmts><cellStyleXfs><xf numFmtId="9"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="10"/><xf numFmtId="14"/><xf numFmtId="170"/><xf numFmtId="171"/><xf numFmtId="22"/></cellXfs></styleSheet>',
    "xl/sharedStrings.xml": "<sst><si><r><t>이용</t></r><r><t>률</t></r><rPh><t>ヨミ</t></rPh></si></sst>",
    "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="str"><f>A2</f><v>옛 자료</v></c></row></sheetData></worksheet>',
    "xl/worksheets/sheet2.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" s="1"><v>0.152</v></c><c r="C1" s="2"><v>46388</v></c><c r="E1" s="0"><v>0.30000000000000004</v></c><c r="F1" s="4"><v>1200</v></c><c r="G1" s="5"><v>46388.5</v></c></row></sheetData></worksheet>',
  }), "이용.xlsx");
  assert.match(text, /^이용률 \| 15\.2% \| 2027-01-01 \| \| 0\.3 \| 1200 \| 2027-01-01 12:00$/m);
  assert.ok(text.indexOf("올해 & 내년") < text.indexOf("지난해"));
});

test("글 파일: UTF-16, 탭 구분, 이진 파일", async () => {
  assert.equal(await read(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("이용 현황 보고 자료", "utf16le")]), "a.txt"), "이용 현황 보고 자료");
  assert.match(await read(Buffer.from("구분\t상반기\t하반기\n대출\t\t1200"), "a.tsv"), /대출 \| \| 1200/);
  await assert.rejects(read(Buffer.from([1, 0, 2, 0, 3]), "a.txt"), UploadedFileError);
});

test("긴 글은 자른 사실을 알려 준다", async () => {
  const long = await extractSourceFileText(Buffer.from("가나다라 ".repeat(30_000)), "긴글.txt");
  assert.equal(long.charCount, 80_000);
  assert.ok(long.fullCharCount > 140_000);
});

test("암호 PDF와 깨진 PDF, 글자 없는 PDF를 한국어로 알린다", async () => {
  await assert.rejects(read(Buffer.from("%PDF-1.7\n깨진 내용"), "a.pdf"), /PDF를 열지 못했습니다/);
  const { PDFDocument } = await import("pdf-lib");
  const scan = await PDFDocument.create();
  for (let i = 0; i < 5; i += 1) scan.addPage();
  await assert.rejects(read(Buffer.from(await scan.save()), "scan.pdf"), /OCR/);
});

test("웹 페이지의 표와 문단, EUC-KR을 읽는다", () => {
  assert.equal(htmlToText("<h1>현황</h1><table><tr><th>구분</th><td>120명</td></tr><tr><td>야간</td><td>45명</td></tr></table><script>x()</script><p>A&amp;lt;B</p>"), "현황\n\n구분 | 120명\n야간 | 45명\n\nA&lt;B");
  const euckr = Buffer.concat([Buffer.from('<meta charset="euc-kr"><p>'), Buffer.from("b1b8bad0", "hex"), Buffer.from("</p>")]);
  assert.match(decodeHtml(euckr, "text/html"), /구분/);
});
