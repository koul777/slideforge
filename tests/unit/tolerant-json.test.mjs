// 깨진 모델 응답을 읽는 시험. node --test tests/unit/tolerant-json.test.mjs
import assert from "node:assert/strict";
import test from "node:test";

import { parseModelJson } from "../../src/lib/tolerant-json.ts";

const deck = { designSystem: "", slides: [{ title: "첫째", bullets: ["가", "나"] }, { title: "둘째", bullets: ["다", "라"] }] };
const json = JSON.stringify(deck);

test("온전한 응답은 그대로 읽는다", () => assert.deepEqual(parseModelJson(json), deck));
test("앞말과 뒷말에 중괄호가 있어도 본문을 고른다", () => {
  assert.deepEqual(parseModelJson(`{2장} 결과입니다.\n${json}\n위 {slides}를 쓰세요.`), deck);
});
test("남은 쉼표와 문자열 속 줄바꿈, 탭을 견딘다", () => {
  const got = parseModelJson('{"slides":[{"title":"첫\n째","bullets":["가\t나",]},]}');
  assert.deepEqual(got, { slides: [{ title: "첫\n째", bullets: ["가\t나"] }] });
});
test("끊긴 응답에서는 끝까지 온 장만 남긴다", () => {
  assert.deepEqual(parseModelJson(json.slice(0, json.indexOf("라"))), { designSystem: "", slides: [deck.slides[0]] });
});
test("한 장만 받는 응답이 끊기면 쓰다 만 장을 돌려주지 않는다", () => {
  assert.equal(parseModelJson('{"slide":{"title":"제목","bullets":["가"'), undefined);
});
test("목록만 온 응답은 이름을 붙여 감싼다", () => {
  assert.deepEqual(parseModelJson(JSON.stringify(deck.slides), "slides"), { slides: deck.slides });
  assert.equal(parseModelJson(JSON.stringify(deck.slides)), undefined);
});
test("JSON이 없으면 undefined", () => {
  for (const text of ["", "죄송합니다. 처리할 수 없습니다.", "{4장}", "{}"]) {
    const got = parseModelJson(text);
    assert.ok(got === undefined || Object.keys(got).length === 0, text);
  }
});
test("__proto__ 이름이 와도 원형을 바꾸지 않는다", () => {
  const got = parseModelJson('{"__proto__":{"polluted":true},"slides":[1,],}');
  assert.equal({}.polluted, undefined);
  assert.equal(Object.getPrototypeOf(got), Object.prototype);
});
