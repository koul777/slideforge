import assert from "node:assert/strict";
import { test } from "node:test";

import { collectSourceNumbers, findUnsupportedNumbers } from "../../src/lib/source-numbers.ts";

const source = collectSourceNumbers(`2027년 상반기 대출은 48,210권으로 지난해 41,500권보다 늘었다. 야간 이용자는 하루 평균 112명이다.
운영 예산은 3억 4,200만 원이고 이 가운데 인건비가 61.5%다. 야간 개관은 20:30까지이며 세 곳에서 시행한다.
구분 | 1월 | 2월
신청 | 320 | 410`);
const check = (text, extra = {}) =>
  findUnsupportedNumbers([{ id: "a", slideNumber: 1, type: "content", title: "제목", bullets: [text], notes: "", ...extra }], source).flatMap((item) => item.numbers);

test("원문에 있거나 반올림, 단위 환산, 간단한 계산으로 나오는 숫자는 알리지 않는다", () => {
  for (const text of [
    "대출 48,210권", "대출 4만 8,210권", "대출 약 4만 8천 권", "48,000여 권", "대출 6,710권 증가", "16.2% 늘었다", "예산 342백만 원", "예산 3.42억 원", "예산 3억 4,200만 원",
    "인건비 약 62%", "세 가지 과제와 3단계 일정", "3곳에서 시행", "신청 410건", "신청 730건", "신청은 1.3대 1로 늘었다", "두 달 동안 하루 112명", "8시 30분까지 야간 개관", "오후 8시 30분", "GPT-4와 5G, 제3차 회의",
  ]) assert.deepEqual(check(text), [], text);
});

test("원문에 없는 숫자는 알린다", () => {
  for (const [text, expected] of [
    ["만족도 92.4%", ["92.4%"]], ["이용자 1,350명", ["1,350명"]], ["절감액 25억 원", ["25억 원"]], ["112% 증가", ["112%"]], ["오후 7시까지", ["오후 7시"]], ["2031년 목표", ["2031년"]], ["1억 5,000만 원", ["1억 5,000만 원"]],
  ]) assert.deepEqual(check(text), expected, text);
});

test("차트 값, KPI, 노트의 숫자도 대조한다", () => {
  assert.deepEqual(check("본문", {
    chart: { chartType: "bar", labels: ["1월", "2월"], values: [320, 999], unit: "건" },
    kpiCards: [{ value: "88점", label: "평가" }], notes: "지난해보다 7,777명 늘었다",
  }), ["88점", "999건", "7,777명(노트)"]);
});

test("원문이 길어도 빠르다", () => {
  const long = collectSourceNumbers(Array.from({ length: 12_000 }, (_, i) => `${i * 7}번 기록 ${i % 97}.${i % 10}%`).join("\n"));
  const slides = Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, slideNumber: i + 1, type: "content", title: "제목", bullets: Array.from({ length: 8 }, (_, j) => `${i * 1000 + j * 13}.${j}건, ${j}${i}.5%`), notes: "" }));
  // 다른 작업이 많은 PC에서도 흔들리지 않게 시계가 아니라 이 프로세스가 쓴 CPU 시간을 잰다.
  const before = process.cpuUsage();
  findUnsupportedNumbers(slides, long);
  const { user, system } = process.cpuUsage(before);
  assert.ok((user + system) / 1000 < 1500, `${(user + system) / 1000}ms`);
});
