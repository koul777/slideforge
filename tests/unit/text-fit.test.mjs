import assert from "node:assert/strict";
import test from "node:test";

import { fitFontSize, LINE_HEIGHT, measureText, textHeight, wrapText } from "../../src/lib/text-fit.ts";
import { formatChartValue } from "../../src/lib/slide-design-quality.ts";

test("긴 낱말의 기본 줄바꿈은 같은 폭을 외부에서 잰 결과와 같다", () => {
  const measured = (...args) => measureText(...args);
  for (const word of ["가😀1.23Wi:".repeat(35), "앞\t가\u00a0가\t뒤   끝", "01가\nA\n"]) {
    for (const width of [1, 6.4, 10, 32, 99.9, 400]) {
      assert.deepEqual(wrapText(word, 10, width), wrapText(word, 10, width, false, measured));
    }
  }
  assert.equal(wrapText("가".repeat(30000), 12, 120).length, 3000);
});

test("차트 값은 소수 자릿수와 개별 단위를 지킨다", () => {
  assert.equal(formatChartValue(1234.56789, "원"), "1,234.568원");
  assert.equal(formatChartValue(-3.5, "%"), "-3.5%");
  assert.equal(formatChartValue(0), "0");
});

test("띄어쓰기에서 줄을 바꾸고 글자를 잃지 않는다", () => {
  const text = "정산 지연의 78%는 증빙 서류 누락에서 시작되며, 담당자가 바뀐 부서에서 더 자주 나타났다";
  const lines = wrapText(text, 20, 300);
  assert.ok(lines.length > 1);
  assert.equal(lines.join(" "), text);
  for (const line of lines) assert.ok(measureText(line, 20, false) <= 300, line);
});

test("한 줄보다 긴 단어는 중간에서 자르되 글자를 잃지 않는다", () => {
  const word = "가".repeat(57);
  const lines = wrapText(`앞 ${word} 뒤`, 10, 100);
  assert.equal(lines.join("").replaceAll(" ", ""), `앞${word}뒤`);
  for (const line of lines) assert.ok(measureText(line, 10, false) <= 100, line);
});

test("칸이 글자 하나보다 좁아도 끝난다", () => {
  assert.equal(wrapText("가나다", 40, 5).join(""), "가나다");
});

test("줄바꿈 문자는 새 줄로 둔다", () => {
  assert.deepEqual(wrapText("첫 줄\n둘째 줄", 10, 500), ["첫 줄", "둘째 줄"]);
});

test("고른 크기는 칸에 들어가고, 반 포인트만 키워도 넘치거나 상한이다", () => {
  const text = "지방보조금 집행 점검 결과와 하반기 정산 지연 예방 대책을 부서별로 정리한 자료";
  const box = { width: 260, height: 90, max: 40, min: 10, bold: true };
  const size = fitFontSize(text, box);
  assert.ok(textHeight(text, size, box.width, true) <= box.height);
  assert.ok(textHeight(text, size + 0.5, box.width, true) > box.height);
  assert.equal(fitFontSize("짧다", box), 40);
});

test("줄 수 제한을 지키고, 못 지킬 만큼 길면 높이를 먼저 지킨다", () => {
  const size = fitFontSize("담당자가 바뀐 부서에서 두 배 더 자주 나타났다", { width: 200, height: 200, max: 30, min: 10, maxLines: 2 });
  assert.ok(wrapText("담당자가 바뀐 부서에서 두 배 더 자주 나타났다", size, 200).length <= 2);
  const long = "긴 문장이 이어집니다 ".repeat(20);
  const small = fitFontSize(long, { width: 300, height: 120, max: 30, min: 12, maxLines: 2 });
  assert.ok(wrapText(long, small, 300).length * small * LINE_HEIGHT <= 120);
});
