/**
 * 모델이 돌려준 글에서 JSON을 찾아 읽는다.
 * 그대로 읽히면 그대로 쓰고, 안 되면 흔한 흠(남은 쉼표, 문자열 속 줄바꿈, 중간에 끊김)만 견디며 읽는다.
 * 끊긴 응답에서는 끝까지 온 항목만 남긴다. 쓰다 만 항목은 버린다.
 */

interface Parsed {
  value: unknown;
  end: number;
  /** 닫는 괄호까지 모두 읽었는지 */
  complete: boolean;
}

const MAX_DEPTH = 40;
const LITERALS: Array<[string, unknown]> = [["true", true], ["false", false], ["null", null]];
const CONTROL_ESCAPES: Record<string, string> = { "\n": "\\n", "\r": "\\r", "\t": "\\t" };

function skipSpace(text: string, at: number) {
  let index = at;
  while (index < text.length && /\s/.test(text[index])) index += 1;
  return index;
}

function readString(text: string, start: number): Parsed | null {
  let raw = "";

  for (let index = start + 1; index < text.length; index += 1) {
    const char = text[index];

    if (char === "\\") {
      raw += char + (text[index + 1] ?? "");
      index += 1;
    } else if (char === '"') {
      try {
        return { value: JSON.parse(`"${raw}"`), end: index + 1, complete: true };
      } catch {
        return null;
      }
    } else if (char < " ") {
      raw += CONTROL_ESCAPES[char] ?? "";
    } else {
      raw += char;
    }
  }

  return { value: undefined, end: text.length, complete: false };
}

function readValue(text: string, at: number, depth: number): Parsed | null {
  const start = skipSpace(text, at);
  const char = text[start];

  if (char === undefined) return { value: undefined, end: start, complete: false };
  if (depth > MAX_DEPTH) return null;
  if (char === '"') return readString(text, start);
  if (char === "{") return readObject(text, start, depth);
  if (char === "[") return readArray(text, start, depth);

  for (const [word, value] of LITERALS) {
    if (text.startsWith(word, start)) return { value, end: start + word.length, complete: true };
  }

  const number = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(start, start + 40))?.[0];

  if (number === undefined) return null;

  const end = start + number.length;
  // 글 끝에 닿은 숫자는 뒤 자리가 잘렸을 수 있다.
  return { value: Number(number), end, complete: end < text.length };
}

function readObject(text: string, start: number, depth: number): Parsed | null {
  const value: Record<string, unknown> = {};
  let index = start + 1;

  for (;;) {
    index = skipSpace(text, index);
    if (index >= text.length) return { value, end: index, complete: false };
    if (text[index] === "}") return { value, end: index + 1, complete: true };
    if (text[index] === ",") { index += 1; continue; }
    if (text[index] !== '"') return null;

    const key = readString(text, index);
    if (!key) return null;
    if (!key.complete) return { value, end: key.end, complete: false };

    index = skipSpace(text, key.end);
    if (index >= text.length) return { value, end: index, complete: false };
    if (text[index] !== ":") return null;

    const item = readValue(text, index + 1, depth + 1);
    if (!item) return null;

    // 맨 바깥 객체의 목록은 끊겨도 앞에서 끝난 항목을 살린다.
    const keepPartial = depth === 0 && Array.isArray(item.value) && item.value.length > 0;
    if (item.complete || keepPartial) {
      Object.defineProperty(value, String(key.value), { value: item.value, enumerable: true, configurable: true, writable: true });
    }
    if (!item.complete) return { value, end: item.end, complete: false };
    index = item.end;
  }
}

function readArray(text: string, start: number, depth: number): Parsed | null {
  const value: unknown[] = [];
  let index = start + 1;

  for (;;) {
    index = skipSpace(text, index);
    if (index >= text.length) return { value, end: index, complete: false };
    if (text[index] === "]") return { value, end: index + 1, complete: true };
    if (text[index] === ",") { index += 1; continue; }

    const item = readValue(text, index, depth + 1);
    if (!item) return null;
    if (!item.complete) return { value, end: item.end, complete: false };
    value.push(item.value);
    index = item.end;
  }
}

function strictParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * 객체 하나를 돌려준다. 못 찾으면 undefined.
 * listKey를 주면 목록만 온 응답을 { [listKey]: 목록 }으로 감싼다.
 */
export function parseModelJson(source: string, listKey?: string): Record<string, unknown> | undefined {
  const accept = (value: unknown): Record<string, unknown> | undefined => {
    if (Array.isArray(value)) {
      return listKey && value.some((item) => item && typeof item === "object") ? { [listKey]: value } : undefined;
    }
    return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
  };

  const text = source.replace(/^\uFEFF/, "").trim();
  const whole = accept(strictParse(text));
  if (whole) return whole;

  let best: { value: Record<string, unknown>; length: number } | undefined;
  let readUpTo = 0;

  // JSON이 시작할 만한 자리에서만 읽어 본다. 앞말에 든 중괄호는 건너뛴다.
  for (const match of text.matchAll(/[{[](?=\s*["{[\]}])/g)) {
    const start = match.index ?? 0;
    // 이미 읽은 값의 안쪽은 다시 보지 않는다. 안쪽 조각을 전체 응답으로 착각하지 않기 위해서다.
    if (start < readUpTo) continue;

    const parsed = readValue(text, start, 0);
    if (!parsed) continue;
    readUpTo = parsed.end;

    const value = accept(parsed.value);
    if (!value || Object.keys(value).length === 0) continue;
    if (!best || parsed.end - start > best.length) best = { value, length: parsed.end - start };
    if (parsed.end >= text.length) break;
  }

  return best?.value;
}
