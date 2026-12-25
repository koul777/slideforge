// 모델 응답을 슬라이드로 바꾸는 시험
import assert from "node:assert/strict";
import test from "node:test";

import { normalizeGeneratedSlides, slideCountNotice } from "../../src/lib/slide-utils.ts";

const options = { title: "분기 보고", purpose: "임원 회의" };
const make = (slides, extra = {}) => normalizeGeneratedSlides(slides, { ...options, ...extra });
const cover = { type: "title", title: "표지", bullets: [] };
const end = { type: "summary", title: "정리", bullets: ["가", "나"] };

test("목록 기호만 떼고 숫자로 시작하는 내용은 남긴다", () => {
  const bullets = ["3개월 시범", "15% 증가", "1.5배 확대", "-5% 감소", "- 붙임표", "• 가운뎃점", "1. 첫째", "2) 둘째", "2027. 8. 9. 납품", "8. 9. 납품"];
  assert.deepEqual(make([cover, { type: "content", title: "본문", bullets: bullets.slice(0, 6) }, end])[1].bullets, ["3개월 시범", "15% 증가", "1.5배 확대", "-5% 감소", "붙임표", "가운뎃점"]);
  assert.deepEqual(make([cover, { type: "content", title: "본문", bullets: bullets.slice(6) }, end])[1].bullets, ["첫째", "둘째", "2027. 8. 9. 납품", "8. 9. 납품"]);
});

test("빈 값이 있어도 차트 이름표와 값이 어긋나지 않는다", () => {
  const [, chart] = make([cover, { type: "chart", title: "차트", chartType: "line", chartLabels: ["1월", "2월", "3월"], chartValues: [10, null, "1,240"] }, end]);
  assert.deepEqual(chart.chart, { chartType: "line", labels: ["1월", "3월"], values: [10, 1240] });
  assert.match(chart.notes, /2월/);
});

test("단위가 붙은 값은 숫자와 단위로 나누고, 원형으로 못 그리는 값은 막대로 바꾼다", () => {
  const [, percent, negative] = make([cover, { type: "chart", title: "비율", chartType: "bar", chartLabels: ["가", "나"], chartValues: ["38%", "62%"] }, { type: "chart", title: "증감", chartType: "pie", chartLabels: ["가", "나"], chartValues: [3, -2] }, end]);
  assert.deepEqual(percent.chart, { chartType: "bar", labels: ["가", "나"], values: [38, 62], unit: "%" });
  assert.equal(negative.chart.chartType, "bar");
});

test("자료가 없는 차트와 KPI는 빈 장이 되지 않는다", () => {
  const slides = make([cover, { type: "chart", title: "차트", bullets: ["글만 있다"], chartLabels: [], chartValues: [] }, { type: "kpi", title: "지표", subtitle: "설명", kpiCards: [] }, end]);
  assert.deepEqual(slides.map((s) => s.type), ["title", "content", "section", "summary"]);
});

test("마지막에 온 차트를 마무리 장으로 바꾸다가 잃지 않는다", () => {
  const slides = make([cover, end, { type: "chart", title: "끝 차트", chartType: "bar", chartLabels: ["가"], chartValues: [1] }]);
  assert.equal(slides[2].type, "chart");
  assert.equal(slides[1].type, "content");
});

test("화면에 싣지 않는 글은 노트에 남긴다", () => {
  const [, chart] = make([cover, { type: "chart", title: "차트", bullets: ["읽는 법"], chartType: "bar", chartLabels: ["가"], chartValues: [1], notes: "설명" }, end]);
  assert.match(chart.notes, /읽는 법/);
});

test("요점이 많으면 나누고 뒤쪽 장을 자르지 않는다", () => {
  const bullets = Array.from({ length: 17 }, (_, i) => `항목 ${i + 1}`);
  const slides = make([cover, { type: "content", title: "많음", bullets }, end]);
  assert.deepEqual(slides.flatMap((s) => (s.type === "content" ? s.bullets : [])), bullets);
  assert.equal(slides.at(-1).title, "정리");
  assert.equal(new Set(slides.map((s) => s.id)).size, slides.length);
});

test("받지 않은 장을 지어내지 않고, 장수가 다르면 알린다", () => {
  assert.equal(make([cover, null, {}, end]).length, 2);
  assert.equal(make([]).length, 0);
  assert.match(slideCountNotice(4, 2, 2), /4장 가운데 2장/);
  assert.match(slideCountNotice(3, 3, 5), /5장/);
  assert.equal(slideCountNotice(3, 3, 3), undefined);
});

test("단위가 섞인 차트 값은 자릿수를 맞추거나 이름표에 단위를 남긴다", () => {
  const chart = (chartValues) => make([cover, { type: "chart", title: "비교", bullets: [], chartType: "bar", chartLabels: ["가", "나"], chartValues }, end])[1].chart;
  assert.deepEqual(chart(["10억 원", "300만 원"]), { chartType: "bar", labels: ["가", "나"], values: [10, 0.03], unit: "억 원" });
  assert.deepEqual(chart(["38%", "12건"]), { chartType: "bar", labels: ["가 (%)", "나 (건)"], values: [38, 12] });
  assert.deepEqual(chart(["1,240백만 원", "980백만 원"]), { chartType: "bar", labels: ["가", "나"], values: [1240, 980], unit: "백만 원" });
});

test("요점이 많은 비교 장을 나눠도 왼쪽과 오른쪽이 섞이지 않는다", () => {
  const left = Array.from({ length: 8 }, (_, i) => `왼쪽 ${i}`);
  const right = Array.from({ length: 7 }, (_, i) => `오른쪽 ${i}`);
  const parts = make([cover, { type: "comparison", title: "비교", bullets: [...left, ...right] }, end]).slice(1, -1);
  assert.equal(parts.length, 2);
  for (const part of parts) {
    const middle = Math.ceil(part.bullets.length / 2);
    assert.equal(part.type, "comparison");
    assert.ok(part.bullets.every((bullet, i) => bullet.startsWith(i < middle ? "왼쪽" : "오른쪽")), part.bullets.join());
  }
  assert.equal(parts.flatMap((part) => part.bullets).length, 15);
});

test("숫자로 읽지 못한 차트 값은 받은 그대로 노트에 남긴다", () => {
  const [, chart] = make([cover, { type: "chart", title: "차트", bullets: [], chartType: "bar", chartLabels: ["4월", "5월", "6월"], chartValues: ["12", "3~5", null] }, end]);
  assert.match(chart.notes, /5월\(3~5\), 6월/);
});

test("요점이 문자열 하나로 와도 줄마다 나눠 모두 남긴다", () => {
  const [, body] = make([cover, { type: "content", title: "본문", bullets: "2,480권을 새로 샀다\n- 7개월 동안 빌려 갔다\n반납함을 B관에 두었다" }, end]);
  assert.deepEqual(body.bullets, ["2,480권을 새로 샀다", "7개월 동안 빌려 갔다", "반납함을 B관에 두었다"]);
});
