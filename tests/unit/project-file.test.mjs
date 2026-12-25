import assert from "node:assert/strict";
import { test } from "node:test";

import { parseProjectFile } from "../../src/lib/project-file.ts";

const file = (data) => JSON.stringify({ app: "SlideForge", version: 1, data });
const slide = (extra) => ({ id: "s", type: "chart", title: "제목", bullets: [], notes: "", ...extra });

test("불러오기: 값이 빠진 차트 항목 때문에 다른 값이 밀리지 않는다", () => {
  const { data } = parseProjectFile(file({ slides: [slide({ chart: { chartType: "bar", labels: ["가", "나", "다"], values: [1, null, 3], unit: "건" } })] }));
  assert.deepEqual(data.slides[0].chart, { chartType: "bar", labels: ["가", "다"], values: [1, 3], unit: "건" });
});

test("불러오기: 항목이 많은 슬라이드와 긴 원문이 줄지 않는다", () => {
  const content = "가".repeat(260_000);
  const { data } = parseProjectFile(file({ content, slides: [slide({
    bullets: Array.from({ length: 18 }, (_, i) => `요점 ${i}`), sourceRefs: Array.from({ length: 11 }, (_, i) => `출처 ${i}`),
    chart: { chartType: "line", labels: Array.from({ length: 24 }, (_, i) => `${i}월`), values: Array.from({ length: 24 }, (_, i) => i) },
    kpiCards: Array.from({ length: 9 }, (_, i) => ({ value: `${i}`, label: "지표" })),
  })] }));
  const [s] = data.slides;
  assert.deepEqual([data.content.length, s.bullets.length, s.sourceRefs.length, s.chart.values.length, s.kpiCards.length], [260_000, 18, 11, 24, 9]);
});

test("불러오기: 깨진 파일과 다른 파일은 한국어로 거절한다", () => {
  assert.throws(() => parseProjectFile(file({ slides: [] }).slice(0, 40)), /중간에 끊겼거나/);
  assert.throws(() => parseProjectFile("[1]"), /[가-힣]/);
  assert.throws(() => parseProjectFile('{"app":"Other","version":1,"data":{}}'), /SlideForge 프로젝트 파일이 아닙니다/);
});
