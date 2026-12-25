import assert from "node:assert/strict";
import test from "node:test";

import { createCanvas } from "@napi-rs/canvas";
import JSZip from "jszip";

import { generatePdfBuffer } from "../../src/lib/pdf/generator.ts";
import { generatePptxBuffer } from "../../src/lib/pptx/generator.ts";
import { splitBulletText } from "../../src/lib/slide-design-quality.ts";
import { pdfProblems, readPdf } from "../measure/lib/pdf-check.mjs";
import { layoutProblems, readPptx } from "../measure/lib/pptx-check.mjs";

const picture = (mime, w = 400, h = 100) => {
  const canvas = createCanvas(w, h);
  canvas.getContext("2d").fillRect(0, 0, w / 2, h);
  return `data:${mime};base64,${canvas.toBuffer(mime).toString("base64")}`;
};
const slide = (type, more = {}) => ({ id: `s-${type}`, slideNumber: 1, type, title: "지역 도서관 운영 결과", bullets: [], notes: "", ...more });
const request = (slides, more = {}) => ({ slides, theme: "clean-white", font: "Pretendard", title: "시험", slideSize: "wide", includeNotes: true, embedFonts: false, ...more });
const squash = (text) => text.replace(/\s+/g, "");
const pdfText = (page) => squash(page.items.map((item) => item.text).join(""));

const long = "야간 개관을 두 시간 늘린 뒤 직장인 이용자가 늘었고 반납 지연은 줄었다";
const THEMES = ["modern-dark", "clean-white", "gradient-blue", "nature-green", "corporate-navy", "creative-coral"];

for (const slideSize of ["wide", "standard"]) {
  test(`긴 제목과 항목 수 상한에서도 칸을 넘지 않는다(${slideSize})`, async () => {
    const title = "야간 개관과 이동 도서관을 함께 운영한 결과 이용자가 늘고 반납 지연이 줄었으며 내년에는 세 곳으로 넓힌다";
    const deck = [
      slide("title", { title, subtitle: long }),
      slide("section", { title, subtitle: long }),
      ...[1, 3, 5, 8].map((n) => slide("content", { title, subtitle: long, bullets: Array.from({ length: n }, (_, i) => `항목 ${i + 1}: ${long}`) })),
      ...[2, 7, 12].map((n) => slide("comparison", { title, subtitle: "지금 방식 vs 바꾼 방식", bullets: Array.from({ length: n }, () => long) })),
      ...[3, 6].map((n) => slide("summary", { title, subtitle: "다음 할 일", bullets: Array.from({ length: n }, () => long) })),
      ...[1, 6].map((n) => slide("kpi", { title, subtitle: long, kpiCards: Array.from({ length: n }, () => ({ value: "1,234만 명", label: "야간 이용자 수", description: long })) })),
      slide("image_content", { title, subtitle: long, bullets: Array.from({ length: 6 }, () => long), imageData: picture("image/png") }),
      slide("chart", { title, subtitle: long, chart: { chartType: "bar", labels: Array.from({ length: 12 }, (_, i) => `${i + 1}월`), values: Array.from({ length: 12 }, (_, i) => i * 3.5), unit: "명" } }),
    ];

    for (const theme of THEMES) {
      const pptx = await readPptx(await generatePptxBuffer(request(deck, { slideSize, theme })));
      pptx.slides.forEach((page, i) => assert.deepEqual(["malgun", "pretendard"].flatMap((font) => layoutProblems(page, font).problems), [], `PPTX ${theme} ${i + 1}장`));
      const pdf = await readPdf(await generatePdfBuffer(request(deck, { slideSize, theme })));
      pdf.forEach((page, i) => assert.deepEqual(pdfProblems(page), [], `PDF ${theme} ${i + 1}장`));
    }
  });
}

test("PDF에 긴 노트와 출처를 자르지 않고 싣고, 끄면 넣지 않는다", async () => {
  const notes = Array.from({ length: 60 }, (_, i) => `${i + 1}번째 설명 문장입니다.`).join(" ");
  const deck = [slide("content", { bullets: ["가: 나"], notes, sourceRefs: ["운영 일지 3쪽"] }), slide("content", { bullets: ["다: 라"] })];
  const pages = await readPdf(await generatePdfBuffer(request(deck)));
  assert.equal(pages.length, 2);
  assert.ok(pdfText(pages[0]).includes(squash(notes)));
  assert.ok(pdfText(pages[0]).includes("운영일지3쪽"));
  const [bare] = await readPdf(await generatePdfBuffer(request(deck, { includeNotes: false })));
  assert.ok(!pdfText(bare).includes("번째설명"));
  assert.equal(Math.round(bare.height), 540);
});

test("깨진 그림, 지원하지 않는 그림이 있어도 내보내기는 끝난다", async () => {
  // 잘린 길이에 따라 예전 코드는 오류 500을 내거나 끝나지 않았다.
  const cut = [0.2, 0.5, 0.9].map((share) => picture("image/png").slice(0, 22 + Math.floor(share * 150) * 4));
  const deck = ["data:image/png;base64,AAAA", ...cut, picture("image/webp"), "data:image/svg+xml;base64,PHN2Zy8+"].map((imageData) =>
    slide("image_content", { bullets: ["요점은 남아야 한다"], imageData }));
  const pages = await readPdf(await generatePdfBuffer(request(deck)));
  for (const page of pages) assert.ok(pdfText(page).includes("요점은남아야한다"));
  assert.ok((await generatePptxBuffer(request(deck))).length > 1000);
});

test("차트 값과 이름이 PDF에 모두 나온다", async () => {
  const labels = ["성인", "청소년", "어린이", "단체", "외부 기관", "온라인", "기타"];
  const values = [12.34, 0, 7, 3.5, 1, 2, 0.05];
  for (const chartType of ["bar", "line", "pie", "doughnut"]) {
    const [page] = await readPdf(await generatePdfBuffer(request([slide("chart", { chart: { chartType, labels, values, unit: "%" } })])));
    for (const label of labels) assert.ok(pdfText(page).includes(squash(label)), `${chartType} ${label}`);
    for (const value of values) assert.ok(pdfText(page).includes(`${value}%`), `${chartType} ${value}`);
  }
});

test("음수가 섞인 차트와 값이 모두 0인 원형 차트도 그린다", async () => {
  const deck = [
    slide("chart", { chart: { chartType: "bar", labels: ["1월", "2월", "3월"], values: [5, -3, 0] } }),
    slide("chart", { chart: { chartType: "pie", labels: ["가", "나"], values: [0, 0] } }),
    slide("chart", { chart: { chartType: "pie", labels: ["전부"], values: [10] } }),
  ];
  const pages = await readPdf(await generatePdfBuffer(request(deck)));
  assert.ok(pdfText(pages[0]).includes("-3"));
  pages.forEach((page) => assert.deepEqual(pdfProblems(page), []));
});

test("작은 JPG와 PNG도 PDF에 들어간다", async () => {
  for (const mime of ["image/jpeg", "image/png"]) {
    const [page] = await readPdf(await generatePdfBuffer(request([slide("image_content", { bullets: ["요점"], imageData: picture(mime, 60, 40) })])));
    assert.equal(page.images, 1, mime);
  }
});

test("시각, 비율, 주소는 쌍점에서 나누지 않고 한 덩어리로 내보낸다", async () => {
  const whole = ["14:00 개회식과 인사말", "오후 3:30에 발표를 시작합니다", "https://example.test/guide 에서 받습니다", "비율은 3:1로 맞춥니다", "점수는 3 : 1 이다", "09:00 - 10:00 등록", "1:N 관계로 묶는다", "주소는 example.test:8080 이다"];
  for (const bullet of whole) assert.deepEqual(splitBulletText(bullet), { lead: "", detail: bullet });
  for (const [bullet, lead, detail] of [
    ["준비물: 노트북", "준비물", "노트북"],
    ["준비물:노트북", "준비물", "노트북"],
    ["장소 - 2층 강당", "장소", "2층 강당"],
    ["14:00 개회식: 인사말과 안내", "14:00 개회식", "인사말과 안내"],
    ["신청 주소: https://example.test/a", "신청 주소", "https://example.test/a"],
    ["2026년: 3개 사업", "2026년", "3개 사업"],
  ]) assert.deepEqual(splitBulletText(bullet), { lead, detail });

  for (let at = 0; at < whole.length; at += 4) {
    const deck = [slide("content", { bullets: whole.slice(at, at + 4) })];
    const [page] = await readPdf(await generatePdfBuffer(request(deck)));
    const zip = await JSZip.loadAsync(await generatePptxBuffer(request(deck)));
    const runs = [...(await zip.file("ppt/slides/slide1.xml").async("string")).matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);
    for (const bullet of whole.slice(at, at + 4)) {
      assert.ok(pdfText(page).includes(squash(bullet)), `PDF ${bullet}`);
      assert.ok(runs.includes(bullet), `PPTX ${bullet}`);
    }
  }
});

test("복사한 글에 섞인 제어 문자가 있어도 파일이 깨지지 않는다", async () => {
  const bad = "제어\u0008문자\u0000와\u000b줄 나눔\uffff";
  const deck = [
    slide("title", { title: bad, subtitle: bad, notes: bad, sourceRefs: [bad] }),
    slide("chart", { chart: { chartType: "bar", labels: [bad, "둘"], values: [1, 2], unit: "명\u001f" } }),
    slide("kpi", { kpiCards: [{ value: "3\u0001", label: bad, description: bad }] }),
  ];
  const zip = await JSZip.loadAsync(await generatePptxBuffer(request(deck, { title: bad })));
  for (const name of Object.keys(zip.files).filter((item) => /\.(xml|rels)$/.test(item))) {
    assert.doesNotMatch(await zip.file(name).async("string"), /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/, name);
  }
  assert.match(await zip.file("ppt/slides/slide1.xml").async("string"), /제어문자와 줄 나눔/);
  const [page] = await readPdf(await generatePdfBuffer(request(deck, { title: bad })));
  assert.ok(pdfText(page).includes("제어문자와줄나눔"));
});
