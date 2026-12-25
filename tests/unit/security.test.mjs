// 막아야 할 입력과 정상 입력을 함께 본다. 바깥 인터넷은 쓰지 않는다.
import assert from "node:assert/strict";
import dns from "node:dns";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, mock, test } from "node:test";
import zlib from "node:zlib";

import JSZip from "jszip";

import { rejectForeignRequest } from "../../src/lib/local-auth-security.ts";
import { extractSourceFileText } from "../../src/lib/office-text-extract.ts";
import { parseBrandFromPptxBuffer } from "../../src/lib/pptx-brand-parser.ts";
import { fetchWebPageText, isPublicAddress } from "../../src/lib/web-extract.ts";

const MB = 1024 * 1024;

async function office(entries) {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(entries)) zip.file(name, content);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

/** ZIP 머리글에 적힌 "풀었을 때 크기"를 모두 작은 값으로 속인다. */
function lieAboutSize(zip, size) {
  const out = Buffer.from(zip);
  for (const [mark, at] of [["504b0304", 22], ["504b0102", 24]]) {
    for (let i = out.indexOf(mark, 0, "hex"); i >= 0; i = out.indexOf(mark, i + 4, "hex")) out.writeUInt32LE(size, i + at);
  }
  return out;
}

const themeXml = '<a:theme><a:srgbClr val="1F4E79"/><a:latin typeface="Noto Sans KR"/></a:theme>';
const slideXml = (text) => `<p:sld><p:sp><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:sp></p:sld>`;
const wordXml = (text) => `<w:document><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`;

test("정상 pptx와 docx는 그대로 읽는다. 읽지 않는 큰 그림이 들어 있어도 막지 않는다", async () => {
  const picture = Buffer.alloc(60 * MB, 1);
  const pptx = await office({ "ppt/theme/theme1.xml": themeXml, "ppt/slides/slide1.xml": slideXml("야간 개관 운영 계획"), "ppt/media/image1.bmp": picture });
  const brand = await parseBrandFromPptxBuffer(pptx, "기관 양식.pptx");
  assert.deepEqual(brand.dominantColors, ["1F4E79"]);
  assert.equal(brand.suggestedFont, "Noto Sans KR");
  assert.match((await extractSourceFileText(pptx, "계획.pptx")).text, /야간 개관 운영 계획/);
  const docx = await office({ "word/document.xml": wordXml("이용 규칙을 다음 달부터 바꾼다"), "word/media/image1.bmp": picture });
  assert.match((await extractSourceFileText(docx, "규칙.docx")).text, /이용 규칙을 다음 달부터 바꾼다/);
});

test("풀면 커지는 pptx와 docx는 막는다. 적힌 크기를 속여도, 여러 항목으로 나눠도 막는다", async () => {
  const big = Buffer.alloc(45 * MB, 97);
  const one = await office({ "ppt/slides/slide1.xml": big });
  const split = await office(Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`ppt/theme/theme${i + 1}.xml`, big.subarray(0, 30 * MB)])));
  const word = await office({ "word/document.xml": big });

  for (const [name, file, read] of [
    ["한 항목", one, parseBrandFromPptxBuffer],
    ["크기를 속인 한 항목", lieAboutSize(one, 100), parseBrandFromPptxBuffer],
    ["다섯 항목", split, parseBrandFromPptxBuffer],
    ["크기를 속인 다섯 항목", lieAboutSize(split, 100), parseBrandFromPptxBuffer],
    ["pptx 원문", one, extractSourceFileText],
    ["docx 원문", word, (file) => extractSourceFileText(file, "a.docx")],
    ["크기를 속인 docx 원문", lieAboutSize(word, 100), (file) => extractSourceFileText(file, "a.docx")],
  ]) {
    // 한도 안에서 끝나더라도 적힌 크기와 다르면 깨진 파일로 본다.
    await assert.rejects(read(file, "a.pptx"), name.startsWith("크기를 속인") ? /지나치게 커지는|일부가 깨져/ : /지나치게 커지는/, name);
  }
});

/** 쪽 내용이 풀면 megabytes만큼 커지는 PDF. */
async function pdfWith(megabytes) {
  const parts = [];
  const deflate = zlib.createDeflate({ level: 1 }).on("data", (part) => parts.push(part));
  deflate.write("BT /F1 12 Tf 72 720 Td (Library opens until nine) Tj ET\n");
  for (let i = 0; i < megabytes; i += 1) if (!deflate.write(Buffer.alloc(MB, 32))) await new Promise((resolve) => deflate.once("drain", resolve));
  await new Promise((resolve) => deflate.once("end", resolve).end());
  const content = Buffer.concat(parts);
  return Buffer.concat([
    Buffer.from("%PDF-1.4\n1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n2 0 obj\n<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n3 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>\nendobj\n5 0 obj\n<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>\nendobj\n"),
    Buffer.from(`4 0 obj\n<</Length ${content.length}/Filter/FlateDecode>>\nstream\n`), content,
    Buffer.from("\nendstream\nendobj\ntrailer<</Size 6/Root 1 0 R>>\n%%EOF"),
  ]);
}

test("풀면 커지는 PDF는 멈추고, 보통 PDF는 읽는다", async () => {
  assert.match((await extractSourceFileText(await pdfWith(1), "안내.pdf")).text, /Library opens until nine/);
  await assert.rejects(extractSourceFileText(await pdfWith(1_600), "a.pdf"), /지나치게 커지거나/);
});

test("항목이 너무 많은 파일과 슬라이드가 없는 파일은 이유를 알린다", async () => {
  const many = await office(Object.fromEntries(Array.from({ length: 5_001 }, (_, i) => [`ppt/slides/slide${i}.xml`, ""])));
  await assert.rejects(parseBrandFromPptxBuffer(many, "a.pptx"), /항목이 너무 많아/);
  await assert.rejects(parseBrandFromPptxBuffer(await office({ "a.txt": "x" }), "a.pptx"), /찾지 못했습니다/);
});

test("바깥에 공개된 주소만 연다", () => {
  const closed = [
    "127.0.0.1", "127.8.9.1", "0.0.0.0", "169.254.169.254", "10.0.0.5", "100.64.0.1", "172.16.3.4", "172.31.255.255", "192.168.0.1", "192.0.0.8", "198.18.0.1", "224.0.0.1", "255.255.255.255",
    "::", "::1", "[::1]", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:c0a8:1", "::ffff:a9fe:a9fe", "64:ff9b::7f00:1", "2002:7f00:1::", "2001:0:7f00:1::", "fe80::1%en0", "fec0::1", "fd00::1", "ff02::1", "", "localhost",
  ];
  for (const address of closed) assert.equal(isPublicAddress(address), false, address);
  for (const address of ["8.8.8.8", "172.15.0.1", "172.32.0.1", "192.167.0.1", "2606:4700::1111", "::ffff:8.8.8.8", "64:ff9b::808:808"]) assert.equal(isPublicAddress(address), true, address);
});

const page = `<html><title>운영 안내</title><p>${"도서관은 평일 밤 아홉 시까지 엽니다. ".repeat(8)}</p></html>`;
const secret = `<html><title>내부</title><p>${"내부 관리 화면의 비밀 내용입니다. ".repeat(8)}</p></html>`;
let server;
let port;
const visited = [];

before(async () => {
  server = http.createServer((request, response) => {
    visited.push(`${request.headers.host}${request.url}`);
    const to = new URL(request.url, "http://x").searchParams.get("to");
    if (to) return response.writeHead(302, { Location: to }).end();
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    return response.end(request.url === "/secret" ? secret : page);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = server.address().port;
});
after(() => server.close());

/** 이름표대로 주소를 알려 준다. 검사를 지나 정해진 주소는 기록만 하고, 실제 연결은 시험 서버로 돌린다. */
async function withNames(names, run) {
  const connected = [];
  const asked = {};
  const lookup = mock.method(dns, "lookup", (name, _options, callback) => {
    const answers = names[name];
    if (!answers) return callback(Object.assign(new Error("no such name"), { code: "ENOTFOUND" }));
    asked[name] = (asked[name] ?? -1) + 1;
    const answer = Array.isArray(answers[0]) ? answers[Math.min(asked[name], answers.length - 1)] : answers;
    return callback(null, answer.map((address) => ({ address, family: address.includes(":") ? 6 : 4 })));
  });
  const original = http.request;
  const request = mock.method(http, "request", (url, options, callback) => original(url, {
    ...options,
    lookup: (name, settings, done) => options.lookup(name, settings, (error, address, family) => {
      if (error) return done(error);
      connected.push(settings.all ? address[0].address : address);
      return settings.all ? done(null, [{ address: "127.0.0.1", family: 4 }]) : done(null, "127.0.0.1", family);
    }),
  }, callback));
  try {
    return await run(connected);
  } finally {
    lookup.mock.restore();
    request.mock.restore();
  }
}

test("공개된 웹 페이지는 읽고, 다른 공개 주소로 넘기면 따라간다", async () => {
  await withNames({ "library.example": ["203.0.112.7"], "www.library.example": ["2606:4700::7"] }, async (connected) => {
    const read = await fetchWebPageText(`http://library.example:${port}/guide`);
    assert.equal(read.title, "운영 안내");
    assert.match(read.text, /밤 아홉 시까지/);
    assert.match((await fetchWebPageText(`http://library.example:${port}/?to=http://www.library.example:${port}/guide`)).text, /밤 아홉 시까지/);
    assert.deepEqual(connected, ["203.0.112.7", "203.0.112.7", "2606:4700::7"], "확인한 바로 그 주소로 연결한다");
  });
});

test("이 PC와 사내망 주소는 어떻게 적어도 열지 않는다", async () => {
  visited.length = 0;
  for (const host of ["127.0.0.1", "127.1", "2130706433", "0x7f.1", "0177.0.0.1", "0", "localhost", "a.localhost", "LOCALHOST.", "[::1]", "[::]", "[::ffff:127.0.0.1]", "[::ffff:7f00:1]", "10.0.0.5", "172.16.0.1", "192.168.0.1", "169.254.169.254", "[fd00::1]", "[fe80::1]"]) {
    await assert.rejects(fetchWebPageText(`http://${host}:${port}/secret`), /사내망 안의 주소/, host);
  }
  assert.deepEqual(visited, []);
});

test("이름이 내부 주소를 가리키거나 중간에 바뀌거나 내부로 넘기면 열지 않는다", async () => {
  const names = {
    "library.example": ["203.0.112.7"],
    "inside.example": ["127.0.0.1"],
    "office.example": ["10.1.2.3"],
    "both.example": ["203.0.112.7", "192.168.0.9"],
    "mapped.example": ["::ffff:127.0.0.1"],
    "changing.example": [["203.0.112.7"], ["127.0.0.1"]],
  };
  await withNames(names, async () => {
    visited.length = 0;
    for (const host of ["inside.example", "office.example", "both.example", "mapped.example"]) {
      await assert.rejects(fetchWebPageText(`http://${host}:${port}/secret`), /사내망 안의 주소/, host);
    }
    for (const target of [`http://127.0.0.1:${port}/secret`, `http://localhost.:${port}/secret`, `http://[::ffff:127.0.0.1]:${port}/secret`, `http://10.0.0.5/secret`, `http://inside.example:${port}/secret`]) {
      await assert.rejects(fetchWebPageText(`http://library.example:${port}/?to=${target}`), /사내망 안의 주소/, target);
    }
    await assert.rejects(fetchWebPageText(`http://changing.example:${port}/?to=http://changing.example:${port}/secret`), /사내망 안의 주소/);
    await assert.rejects(fetchWebPageText(`http://library.example:${port}/?to=file:///etc/hosts`), /http\/https/);
    assert.deepEqual(visited.filter((item) => /^[^?]*\/secret$/.test(item)), []);
  });
});

test("다른 웹사이트가 시킨 요청만 막는다", () => {
  const request = (headers) => new Request("http://127.0.0.1:3000/api/export-pdf", { method: "POST", headers: { host: "127.0.0.1:3000", ...headers } });
  assert.equal(rejectForeignRequest(request({})), null);
  assert.equal(rejectForeignRequest(request({ origin: "http://127.0.0.1:3000", "sec-fetch-site": "same-origin" })), null);
  for (const headers of [{ origin: "http://evil.example" }, { origin: "null" }, { origin: "http://127.0.0.1:9999" }, { "sec-fetch-site": "cross-site" }, { host: "evil.example:3000" }, { referer: "http://evil.example/a" }]) {
    assert.equal(rejectForeignRequest(request(headers)).status, 403, JSON.stringify(headers));
  }
});

test("모든 API가 요청을 보낸 곳을 먼저 확인한다", () => {
  const api = path.resolve(import.meta.dirname, "../../src/app/api");
  const routes = fs.readdirSync(api, { recursive: true }).filter((name) => name.endsWith("route.ts"));
  assert.ok(routes.length >= 14);
  for (const name of routes) {
    const code = fs.readFileSync(path.join(api, name), "utf8");
    for (const part of code.split(/^export async function /m).slice(1)) {
      const [, method, input, body] = part.match(/^(\w+)\((.*?)\)\s*\{\s*([\s\S]*)$/);
      // 인자를 받지 않는 두 곳은 "지원하지 않음"만 돌려준다.
      if (input === "") assert.match(body, /status: 410/, `${name} ${method}`);
      else assert.match(body, /^const \w+ = (?:rejectForeignRequest|validateLocalAuthRequest)\(request/, `${name} ${method}`);
    }
  }
});
