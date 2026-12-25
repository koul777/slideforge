import type { GeneratedSlide } from "@/types";

/** 글에서 읽은 숫자 하나. "1억 2,000만 원을"은 value 120000000, unit "원", text "1억 2,000만 원". */
interface FoundNumber {
  text: string;
  /** text 끝에 붙인 단위(앞의 빈칸 포함) */
  shownUnit: string;
  value: number;
  /** 화면에 적힌 마지막 자리의 크기. 반올림한 값인지 볼 때 쓴다. */
  step: number;
  unit: string;
  approximate: boolean;
}

export interface SourceNumbers {
  numbers: FoundNumber[];
  byValue: Map<number, FoundNumber[]>;
}

export interface UnsupportedNumbers {
  slideNumber: number;
  numbers: string[];
}

const SCALES: Record<string, number> = {
  천: 1e3, 만: 1e4, 십만: 1e5, 백만: 1e6, 천만: 1e7, 억: 1e8, 십억: 1e9, 백억: 1e10, 천억: 1e11, 조: 1e12,
};
const NUMBER = /(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s?(천억|백억|십억|천만|백만|십만|조|억|만|천)(?![가-힣]*(?:큼|약|일))|)/gu;
const ROUGHLY = /^\s?(?:여|가량|정도|남짓|안팎)\s?/u;
const UNIT = /^\s?(%p|%|퍼센트|프로|개월|개소|시간|분기|[A-Za-z]+|(?![이가을를은는의에로과와도만])[가-힣])/u;
/** 값이 같아도 단위가 다르면 다른 사실인 것들 */
const STRICT_UNITS = new Set(["%", "시", "월", "일", "년", "분기"]);
/** "세 가지", "2단계", "3대 과제"처럼 자료의 짜임을 세는 말은 사실 주장이 아니다. */
const STRUCTURE_AFTER = /^\s?(?:가지|단계|번째|순위|대\s|축|개\s?(?:항목|과제|단계|축|영역|분야|원칙|질문|방향|요소|파트))/u;
const NAME_BEFORE = /(?:[A-Za-z][-\s]?|제\s?|No\.\s?)$/u;
const NAME_AFTER = /^(?:G|D|K|P)(?![A-Za-z])/;
const KOREAN_COUNTS: Record<string, number> = {
  한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12, 스무: 20,
};
const KOREAN_COUNT = /(?<![가-힣])(열한|열두|다섯|여섯|일곱|여덟|아홉|스무|한|두|세|네|열)\s?(개월|시간|분기|달|개|명|번|곳|건|배|시|팀|주|장|권|차례)/gu;

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-9);

/** 경쟁률처럼 "4.6 대 1"로 적은 비 */
const RATIO = /^\s?(?:대|:)\s?1(?![\d.,])/;

function normalizeUnit(text: string) {
  if (RATIO.test(text)) return "배";
  const unit = text.replace(ROUGHLY, "").match(UNIT)?.[1] ?? "";
  return unit === "퍼센트" || unit === "프로" || unit === "%p" ? "%" : unit;
}

function readNumbers(text: string): FoundNumber[] {
  const found: FoundNumber[] = [];
  let previous: { end: number; scale: number } | null = null;

  for (const match of text.matchAll(NUMBER)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const amount = Number(match[1].replace(/,/g, "") + (match[2] ?? ""));
    const scale = match[3] ? SCALES[match[3]] : 1;
    const before = text.slice(Math.max(0, start - 6), start);
    const after = text.slice(end, end + 12);
    const shownUnit = after.match(RATIO)?.[0] ?? after.match(UNIT)?.[0] ?? "";
    const step = scale * 10 ** -(match[2] ? match[2].length - 1 : 0);

    // "1억 2,000만"처럼 큰 자리 뒤에 바로 이어지는 작은 자리는 한 숫자로 합친다.
    if (previous && previous.scale > scale && previous.scale > 1 && amount * scale < previous.scale && /^\s?$/.test(text.slice(previous.end, start))) {
      const whole = found[found.length - 1];
      if (whole) {
        whole.text = whole.text.slice(0, whole.text.length - whole.shownUnit.length) + text.slice(previous.end, end) + shownUnit;
        whole.shownUnit = shownUnit;
        whole.value += amount * scale;
        whole.step = step;
        whole.unit = normalizeUnit(after);
        previous = { end, scale };
        continue;
      }
    }

    previous = { end, scale };

    if (/\d\s?(?:대|:)\s?$/.test(before) && amount === 1) {
      previous = null;
      continue;
    }

    if (NAME_BEFORE.test(before) || NAME_AFTER.test(after)) {
      previous = null;
      continue;
    }

    if (Number.isInteger(amount) && amount <= 10 && scale === 1 && STRUCTURE_AFTER.test(after)) {
      previous = null;
      continue;
    }

    const unit = normalizeUnit(after);
    found.push({
      text: (unit === "시" ? (before.match(/(?:오전|오후|새벽|아침|저녁|밤)\s?$/)?.[0] ?? "") : "") + match[0] + shownUnit,
      shownUnit,
      // "오후 10시"는 22시로 맞춰 "22:00"과 견준다.
      value: unit === "시" && amount < 12 && /(?:오후|저녁|밤)\s?$/.test(before) ? amount + 12 : amount * scale,
      step,
      unit,
      approximate: /(?:약|대략|거의)\s?$/.test(before) || ROUGHLY.test(after),
    });
  }

  return found;
}

/** 원문에 나온 숫자를 모은다. 원문이 길 수 있으므로 한 번만 부르고 결과를 다시 쓴다. */
export function collectSourceNumbers(source: string): SourceNumbers {
  const numbers = readNumbers(source);

  for (const match of source.matchAll(KOREAN_COUNT)) {
    numbers.push({ text: match[0], shownUnit: "", value: KOREAN_COUNTS[match[1]], step: 1, unit: normalizeUnit(match[2]), approximate: false });
  }

  if (/절반/.test(source)) {
    numbers.push({ text: "절반", shownUnit: "", value: 50, step: 1, unit: "%", approximate: true });
  }

  const byValue = new Map<number, FoundNumber[]>();
  for (const number of numbers) {
    const same = byValue.get(number.value);
    if (same) same.push(number);
    else byValue.set(number.value, [number]);
  }

  return { numbers, byValue };
}

/** 적힌 자릿수까지 반올림하거나 버리면 같은 값인지 본다. */
function matchesRounded(shown: FoundNumber, exact: number) {
  if (!Number.isFinite(exact)) return false;
  let step = shown.step;

  if (shown.approximate) {
    while (step < shown.value && close((shown.value / (step * 10)) % 1, 0)) step *= 10;
  }

  const difference = exact - shown.value;
  return Math.abs(difference) <= step / 2 + 1e-9 || (shown.approximate && difference >= 0 && difference < step);
}

function isInSource(shown: FoundNumber, source: SourceNumbers) {
  const sameValue = [
    ...(source.byValue.get(shown.value) ?? []),
    // 슬라이드에 "오후"를 빼고 "8시"라고만 적었으면 원문의 20시도 같은 때로 본다.
    ...(shown.unit === "시" && shown.value < 12 ? (source.byValue.get(shown.value + 12) ?? []) : []),
  ];

  if (sameValue.some((number) => !STRICT_UNITS.has(shown.unit) || number.unit === shown.unit || number.unit === "")) {
    return true;
  }

  return source.numbers.some((number) =>
    number.step < shown.step * (shown.approximate ? 10 : 1) && number.unit === shown.unit && matchesRounded(shown, number.value));
}

/** 두 값의 합, 차, 비율, 증감률로 나오는 숫자인지 본다. */
function isComputedFrom(shown: FoundNumber, a: FoundNumber, b: FoundNumber) {
  if (a.unit !== b.unit || a.value === b.value) return false;
  const [large, small] = a.value > b.value ? [a.value, b.value] : [b.value, a.value];

  if (shown.unit === "%" && [(small / large) * 100, (large / small) * 100, ((large - small) / large) * 100, ((large - small) / small) * 100].some((value) => matchesRounded(shown, value))) {
    return true;
  }

  if (shown.unit === "배") return matchesRounded(shown, large / small);
  // 표의 칸에는 단위가 없는 일이 많다.
  return (shown.unit === a.unit || a.unit === "") && (matchesRounded(shown, large - small) || matchesRounded(shown, large + small));
}

/** 원문에 잇달아 나온 값을 셋 이상 더한 합계인지 본다. 예: 도서관 다섯 곳의 방문자 수를 더한 값 */
function isRunningTotal(shown: FoundNumber, numbers: FoundNumber[]) {
  return numbers.some((first, start) => {
    let total = first.value;

    for (let index = start + 1; index < Math.min(numbers.length, start + 12); index += 1) {
      if (numbers[index].unit !== first.unit) return false;
      total += numbers[index].value;
      if (index > start + 1 && (shown.unit === first.unit || first.unit === "") && matchesRounded(shown, total)) return true;
    }

    return false;
  });
}

function slideTexts(slide: GeneratedSlide) {
  const unit = slide.chart?.unit ?? "";
  return {
    screen: [
      slide.title,
      slide.subtitle ?? "",
      ...slide.bullets,
      ...(slide.kpiCards ?? []).flatMap((card) => [card.value, card.label, card.description ?? ""]),
      ...(slide.chart?.labels ?? []),
      ...(slide.chart?.values ?? []).map((value) => `${Math.abs(value)}${unit}`),
    ].join("\n"),
    notes: slide.notes,
  };
}

/** 슬라이드에는 있는데 원문에서 찾지 못했고, 원문 숫자로 간단히 계산되지도 않는 숫자를 장마다 모은다. */
export function findUnsupportedNumbers(slides: GeneratedSlide[], source: SourceNumbers): UnsupportedNumbers[] {
  const results: UnsupportedNumbers[] = [];

  for (const slide of slides) {
    const { screen, notes } = slideTexts(slide);
    const onScreen = readNumbers(screen);
    const inNotes = readNumbers(notes);
    const supported = [...onScreen, ...inNotes].filter((number) => isInSource(number, source));
    const isComputed = (shown: FoundNumber) =>
      supported.some((a, index) => supported.slice(index + 1).some((b) => isComputedFrom(shown, a, b))) ||
      source.numbers.some((a, index) => index > 0 && isComputedFrom(shown, a, source.numbers[index - 1])) ||
      isRunningTotal(shown, source.numbers);
    const missing = (numbers: FoundNumber[]) =>
      [...new Set(numbers.filter((number) => !supported.includes(number) && !isComputed(number)).map((number) => number.text.trim()))];
    const screenMissing = missing(onScreen);
    const all = [
      ...screenMissing,
      ...missing(inNotes).filter((text) => !screenMissing.includes(text)).map((text) => `${text}(노트)`),
    ];

    if (all.length > 0) {
      results.push({ slideNumber: slide.slideNumber, numbers: all });
    }
  }

  return results;
}

export function listSlideNumbers(slides: GeneratedSlide[]) {
  return [...new Set(slides.flatMap((slide) => readNumbers(slideTexts(slide).screen).map((number) => number.text.trim())))];
}
