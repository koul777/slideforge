// 작지만 읽는 데 오래 걸리거나 메모리를 많이 쓰게 만든 파일. 빨리 끝나야 하고, 정상 내용은 그대로 읽혀야 한다.
import assert from "node:assert/strict";
import { test } from "node:test";

import JSZip from "jszip";

import { extractSourceFileText } from "../../src/lib/office-text-extract.ts";
import { htmlToText } from "../../src/lib/web-extract.ts";

const LIMIT_MS = 4_000;

async function office(entries) {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(entries)) zip.file(name, content);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

async function quickly(run) {
  const started = performance.now();
  try {
    return await run();
  } finally {
    const ms = performance.now() - started;
    assert.ok(ms < LIMIT_MS, `${Math.round(ms)}ms 걸림`);
  }
}

const sheet = (rows) => `<worksheet><sheetData>${rows}</sheetData></worksheet>`;
const word = (body) => `<w:document><w:body>${body}</w:body></w:document>`;
const cell = (inner) => `<w:tbl><w:tr><w:tc>${inner}</w:tc></w:tr></w:tbl>`;
const paragraph = (text) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;

test("같은 긴 글을 여러 칸이 가리키는 엑셀은 읽다가 멈추고 이유를 알린다", async () => {
  const cells = '<c t="s"><v>0</v></c>'.repeat(1_000);
  const file = await office({
    "xl/sharedStrings.xml": `<sst><si><t>${"가".repeat(240_000)}</t></si></sst>`,
    "xl/worksheets/sheet1.xml": sheet(`<row>${cells}</row>`.repeat(100)),
  });
  await quickly(() => assert.rejects(extractSourceFileText(file, "a.xlsx"), /글이 너무 많아/));
});

test("같은 긴 글을 몇 칸만 가리키면 그대로 읽고 전체 글자 수를 알린다", async () => {
  const file = await office({
    "xl/sharedStrings.xml": `<sst><si><t>${"가".repeat(30_000)}</t></si></sst>`,
    "xl/worksheets/sheet1.xml": sheet('<row><c t="s"><v>0</v></c></row>'.repeat(4)),
  });
  const read = await extractSourceFileText(file, "a.xlsx");
  assert.equal(read.charCount, 80_000);
  assert.equal(read.fullCharCount, "[Sheet 1]\n".length + 4 * 30_000 + 3);
});

test("칸 안에 빈칸이 아주 길어도 바로 읽는다. 여러 줄인 칸은 한 줄로 잇는다", async () => {
  const gap = " ".repeat(200_000);
  const document = await office({ "word/document.xml": word(cell(paragraph(`열람${gap}실`) + paragraph("이층") + paragraph("") + paragraph("창가")) + paragraph("이용 안내문")) });
  assert.match((await quickly(() => extractSourceFileText(document, "a.docx"))).text, /^열람 실 이층 창가$/m);
  const book = await office({
    "xl/sharedStrings.xml": `<sst><si><t>열람${gap}실 \n\n 이층</t></si></sst>`,
    "xl/worksheets/sheet1.xml": sheet(`<row><c t="s"><v>0</v></c><c t="inlineStr"><is><t>자료${gap}실\n삼층</t></is></c></row>`),
  });
  assert.match((await quickly(() => extractSourceFileText(book, "a.xlsx"))).text, /^열람 실 이층 \| 자료 실 삼층$/m);
});

test("표가 수천 겹이면 읽지 않고 이유를 알린다. 몇 겹이면 그대로 읽는다", async () => {
  const nested = (depth, inner) => "<w:tbl><w:tr><w:tc>".repeat(depth) + inner + "</w:tc></w:tr></w:tbl>".repeat(depth);
  const deep = await office({ "word/document.xml": word(nested(5_000, paragraph("가".repeat(500_000)))) });
  await quickly(() => assert.rejects(extractSourceFileText(deep, "a.docx"), /겹/));
  const shallow = await office({ "word/document.xml": word(nested(8, paragraph("여덟 겹 표 안의 글"))) });
  assert.match((await extractSourceFileText(shallow, "a.docx")).text, /여덟 겹 표 안의 글/);
});

test("목차가 같은 시트를 되풀이해도 한 번만 읽는다", async () => {
  const file = await office({
    "xl/workbook.xml": `<workbook><sheets>${'<sheet name="좌석" r:id="rId1"/>'.repeat(200_000)}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/worksheets/sheet1.xml": sheet('<row><c t="inlineStr"><is><t>열람실 좌석 현황</t></is></c></row>'),
  });
  assert.equal((await quickly(() => extractSourceFileText(file, "a.xlsx"))).text, "[Sheet 1: 좌석]\n열람실 좌석 현황");
});

test("서식 글과 통합 문서 설정이 비정상으로 길어도 바로 끝난다. 1904년 기준 날짜는 그대로 읽는다", async () => {
  const read = async (workbook, code) => (await quickly(async () => extractSourceFileText(await office({
    "xl/workbook.xml": workbook,
    "xl/styles.xml": `<styleSheet><numFmts><numFmt numFmtId="170" formatCode="${code}"/></numFmts><cellXfs><xf numFmtId="14"/><xf numFmtId="170"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": sheet('<row><c s="0"><v>44926</v></c><c t="inlineStr"><is><t>개관한 날의 기록</t></is></c></row>'),
  }), "a.xlsx"))).text;
  assert.match(await read('<workbook><workbookPr date1904="1"/></workbook>', "0"), /^2027-01-01 \| /m);
  assert.match(await read("<workbookPr ".repeat(300_000), "[".repeat(300_000)), /개관한 날의 기록/);
});

test("닫히지 않은 태그가 많은 웹 페이지도 바로 끝난다. 보이지 않는 부분은 빼고 읽는다", async () => {
  for (const piece of ["<!--", "<script>", "<svg ", "<", "<title>", "</td "]) {
    await quickly(async () => htmlToText(`<p>본문</p>${piece.repeat(1_000_000 / piece.length)}`));
  }
  assert.equal(
    htmlToText('<!-- <script> --><p>첫 문단</p><script>var a = "<!--";</script ><style>p{}</style><p>둘째 문단</p><!-- 끝 --><SVG><text>그림</text></SVG>5 < 7'),
    "첫 문단\n\n둘째 문단\n\n5 < 7",
  );
});
