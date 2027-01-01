// 시각(14:00), 비율(3:1, 1:N), 주소(https://, 이름:8080), 범위(09:00 - 10:00) 안의 기호.
const INSIDE_VALUE = /[A-Za-z0-9][:：](?=[A-Za-z0-9])|\d\s+[:：—–-](?=\s+\d)|[:：](?=\/\/|\\)/g;

/** "준비물: 노트북"을 항목과 설명으로 나눈다. 값 안에 든 쌍점에서는 나누지 않는다. */
export function splitBulletText(value: string) {
  const text = value.trim();
  // 자리는 그대로 두고 기호만 가려, 찾은 길이로 원래 글을 자른다.
  const masked = text.replace(INSIDE_VALUE, (part) => part.replace(/[:：—–-]/, "\u0001"));
  const match = masked.match(/^(.{2,30}?)(?:\s*[:：]\s*|\s+[—–-]\s+)(.+)$/u);

  if (!match) {
    return { lead: "", detail: text };
  }

  return {
    lead: text.slice(0, match[1].length).trim(),
    detail: text.slice(-match[2].length).trim(),
  };
}

/** 비교 장의 두 칸 제목. 부제가 "A vs B" 꼴이면 나누어 쓰고, 아니면 기본 이름을 쓴다. */
export function getComparisonHeadings(subtitle?: string): readonly [string, string] {
  const parts = (subtitle ?? "")
    .split(/\s(?:vs\.?|VS\.?|대|\/|\|)\s/)
    .map((part) => part.trim())
    .filter(Boolean);

  return parts.length > 1 ? [parts[0], parts[1]] : ["현재", "목표"];
}

export function splitBalanced<T>(items: T[]) {
  const midpoint = Math.ceil(items.length / 2);
  return [items.slice(0, midpoint), items.slice(midpoint)] as const;
}

/** 카드 배열. 화면 미리보기, PPTX, PDF가 함께 쓴다. */
export function getGridShape(itemCount: number) {
  if (itemCount <= 3) {
    return { columns: Math.max(itemCount, 1), rows: 1 };
  }

  if (itemCount <= 4) {
    return { columns: 2, rows: 2 };
  }

  const columns = itemCount <= 9 ? 3 : 4;
  return { columns, rows: Math.ceil(itemCount / columns) };
}

export function getChartRange(values: number[]) {
  const finiteValues = values.filter(Number.isFinite);
  return { min: Math.min(...finiteValues, 0), max: Math.max(...finiteValues, 0) };
}

const chartNumberFormat = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 3 });

export function formatChartValue(value: number, unit?: string) {
  return `${chartNumberFormat.format(value)}${unit ?? ""}`;
}
