// 문서 파일(XML)에 쓸 수 없는 글자. PDF나 한글 문서에서 복사한 글에 섞여 들어온다.
const LINE_BREAKS = /[\u000B\u000C]/g;
const NOT_ALLOWED = /[\u0000-\u0008\u000E-\u001F\uFFFE\uFFFF]/g;

/** 값 안의 모든 글에서 문서 파일을 깨뜨리는 글자를 뺀다. 줄 나눔으로 쓰이던 글자는 앞뒤 낱말이 붙지 않게 빈칸으로 바꾼다. */
export function withoutControlCharacters<T>(value: T): T {
  if (typeof value === "string") {
    return (value.startsWith("data:") ? value : value.replace(LINE_BREAKS, " ").replace(NOT_ALLOWED, "")) as T;
  }

  if (Array.isArray(value)) {
    return value.map(withoutControlCharacters) as T;
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutControlCharacters(item)])) as T;
  }

  return value;
}
