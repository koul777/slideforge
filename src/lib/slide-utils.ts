import type { AISlide, ChartSpec, GeneratedSlide, KpiCard, SlideType } from "@/types";

interface NormalizeOptions {
  title: string;
  purpose: string;
  /** AI 이미지 덱: 주제 힌트만, bullet 자동 채우기 안 함 */
  blueprintOnly?: boolean;
  /** 단일 슬라이드 재생성: 첫 장 title/마지막 summary 강제 규칙을 적용하지 않음 */
  singleSlide?: boolean;
}

function createSlideId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `slide-${crypto.randomUUID()}`;
  }

  return `slide-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeText(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() || fallback : fallback;
}

/** 목록 기호만 뗀다. "3개월", "15% 증가", "1.5배", "-5%"처럼 숫자로 시작하는 내용은 건드리지 않는다. */
function stripLeadingMarker(value: string) {
  return value
    .replace(/^\s*(?:[•·▪▶▷]\uFE0E?\s*|[-*]\s+|\(?\d{1,2}[.)]\s+(?!\d))/u, "")
    .trim();
}

const SLIDE_TYPES: SlideType[] = [
  "title",
  "content",
  "section",
  "comparison",
  "summary",
  "image_content",
  "chart",
  "kpi",
];

function normalizeSlideType(value: unknown, fallback: SlideType) {
  const normalized = normalizeText(value);
  return SLIDE_TYPES.includes(normalized as SlideType) ? (normalized as SlideType) : fallback;
}

/** 문자열 하나, 숫자, { text } 같은 객체로 온 항목도 글로 바꾼다. */
function bulletText(item: unknown): string {
  if (typeof item === "number") {
    return String(item);
  }

  if (item && typeof item === "object" && !Array.isArray(item)) {
    return Object.values(item)
      .filter((part) => (typeof part === "string" && part.trim()) || typeof part === "number")
      .join(": ");
  }

  return normalizeText(item);
}

function normalizeBullets(value: unknown) {
  const items = Array.isArray(value) ? value : typeof value === "string" ? value.split(/\r?\n/) : [];
  return items.map((item) => stripLeadingMarker(bulletText(item))).filter(Boolean);
}

const CHART_TYPES: ChartSpec["chartType"][] = ["bar", "line", "pie", "doughnut"];

/** "1,240"이나 "38%"처럼 글로 온 값을 숫자와 단위로 나눈다. "3~5"처럼 하나로 정할 수 없는 값은 버린다. */
function readChartValue(value: unknown): { value: number; unit: string } | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? { value, unit: "" } : null;
  }

  const match = normalizeText(value).match(/^([-−+]?)((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*([^\d\s~]{0,6}(?: [^\d\s~]{1,6})?)$/u);

  if (!match) {
    return null;
  }

  const amount = Number(match[2].replace(/,/g, ""));
  return { value: match[1] === "-" || match[1] === "−" ? -amount : amount, unit: match[3] };
}

const UNIT_SCALES: Record<string, number> = {
  "": 1, 천: 1e3, 만: 1e4, 십만: 1e5, 백만: 1e6, 천만: 1e7, 억: 1e8, 십억: 1e9, 백억: 1e10, 천억: 1e11, 조: 1e12,
};

/**
 * "10억 원"과 "300만 원"처럼 자릿수만 다른 단위는 큰 쪽으로 맞추고,
 * "%"와 "건"처럼 다른 단위가 섞였으면 값마다 단위를 이름표에 적는다.
 */
function mergeChartUnits(points: Array<{ label: string; value: number; unit: string }>) {
  const units = [...new Set(points.map((point) => point.unit))];

  if (units.length <= 1) {
    return { points, unit: units[0] || undefined };
  }

  const split = (unit: string) => {
    const [, scale = "", base = ""] = unit.match(/^(천억|백억|십억|천만|백만|십만|조|억|만|천)?\s*(.*)$/u) ?? [];
    return { scale, base };
  };

  if (new Set(units.map((unit) => split(unit).base)).size === 1 && !units.includes("")) {
    const largest = units.reduce((a, b) => (UNIT_SCALES[split(a).scale] >= UNIT_SCALES[split(b).scale] ? a : b));
    const divisor = UNIT_SCALES[split(largest).scale];
    return {
      points: points.map((point) => ({
        ...point,
        value: Number(((point.value * UNIT_SCALES[split(point.unit).scale]) / divisor).toPrecision(12)),
      })),
      unit: largest,
    };
  }

  return {
    points: points.map((point) => ({ ...point, label: point.unit ? `${point.label} (${point.unit})` : point.label })),
    unit: undefined,
  };
}

/** 이름표와 값을 자리대로 짝짓는다. 값이 없는 항목은 이름과 함께 빼고, 뺀 이름을 알려 준다. */
function normalizeChart(slide: AISlide | GeneratedSlide): { chart?: ChartSpec; dropped: string[] } {
  if ("chart" in slide && slide.chart && slide.chart.labels.length > 0) {
    return { chart: slide.chart, dropped: [] };
  }

  const { chartType, chartLabels, chartValues } = slide as AISlide;

  if (!Array.isArray(chartLabels) || !Array.isArray(chartValues) || (chartType === "none" && slide.type !== "chart")) {
    return { dropped: [] };
  }

  const pairs = chartLabels.map((label, index) => ({
    label: bulletText(label),
    read: readChartValue(chartValues[index]),
  }));
  const usable = pairs.filter((pair) => pair.label && pair.read);

  if (usable.length === 0) {
    return { dropped: [] };
  }

  const { points, unit } = mergeChartUnits(usable.map((pair) => ({ label: pair.label, ...pair.read! })));
  const values = points.map((point) => point.value);
  const known = CHART_TYPES.includes(chartType as ChartSpec["chartType"])
    ? (chartType as ChartSpec["chartType"])
    : "bar";
  // 음수나 합계 0은 원형 차트로 그릴 수 없다.
  const roundable = values.every((value) => value >= 0) && values.some((value) => value > 0);

  return {
    chart: {
      chartType: (known === "pie" || known === "doughnut") && !roundable ? "bar" : known,
      labels: points.map((point) => point.label),
      values,
      ...(unit ? { unit } : {}),
    },
    dropped: pairs
      .map((pair, index) => ({ ...pair, raw: bulletText(chartValues[index]) }))
      .filter((pair) => pair.label && !pair.read)
      .map((pair) => (pair.raw ? `${pair.label}(${pair.raw})` : pair.label)),
  };
}

function normalizeKpiCards(slide: AISlide | GeneratedSlide): KpiCard[] | undefined {
  if (!Array.isArray(slide.kpiCards)) {
    return undefined;
  }

  const cards = slide.kpiCards
    .filter((card) => Boolean(card && typeof card === "object"))
    .map((card) => ({
      value: bulletText(card.value),
      label: bulletText(card.label),
      description: bulletText(card.description),
    }))
    .filter((card) => card.value && card.label);

  return cards.length > 0 ? cards : undefined;
}

function normalizeImagePrompt(slide: AISlide | GeneratedSlide) {
  if ("imagePrompt" in slide && typeof slide.imagePrompt === "string") {
    const prompt = slide.imagePrompt.trim();
    return prompt || undefined;
  }

  return undefined;
}

function normalizeSourceRefs(slide: AISlide | GeneratedSlide) {
  const sourceRefs = "sourceRefs" in slide ? slide.sourceRefs : undefined;

  if (!Array.isArray(sourceRefs)) {
    return undefined;
  }

  const normalized = sourceRefs
    .map((item) => normalizeText(item))
    .filter(Boolean)
    .slice(0, 12);

  return normalized.length > 0 ? normalized : undefined;
}

/** 한 장에 담는 요점 수. 배치 코드가 글자 크기를 맞추므로 이보다 많을 때만 장을 나눈다. */
function getMaxBulletCount(type: SlideType) {
  switch (type) {
    case "comparison":
      return 12;
    case "summary":
      return 6;
    case "content":
      return 8;
    case "image_content":
      return 6;
    default:
      return 0;
  }
}

function splitDenseSlides(slides: GeneratedSlide[]) {
  return slides.flatMap((slide) => {
    const maxBullets = getMaxBulletCount(slide.type);

    if (maxBullets === 0 || slide.bullets.length <= maxBullets) {
      return [slide];
    }

    const parts = Math.ceil(slide.bullets.length / maxBullets);
    const size = Math.ceil(slide.bullets.length / parts);
    const isComparison = slide.type === "comparison";
    // 비교 장은 앞 절반이 왼쪽, 뒤 절반이 오른쪽이다. 나눌 때도 양쪽에서 같은 수만큼 가져온다.
    const half = Math.ceil(slide.bullets.length / 2);
    const sideSize = Math.ceil(half / parts);
    const pick = (part: number) =>
      isComparison
        ? [
            ...slide.bullets.slice(0, half).slice(part * sideSize, (part + 1) * sideSize),
            ...slide.bullets.slice(half).slice(part * sideSize, (part + 1) * sideSize),
          ]
        : slide.bullets.slice(part * size, (part + 1) * size);

    return Array.from({ length: parts }, (_, part) => ({
      ...slide,
      id: part === 0 ? slide.id : createSlideId(),
      type: part === 0 || isComparison ? slide.type : ("content" as const),
      title: part === 0 ? slide.title : `${slide.title} (계속 ${part + 1})`,
      bullets: pick(part),
    }));
  });
}

/** 담을 자료가 없는 차트·KPI·본문 장이 빈 화면으로 나오지 않게 실제 내용에 맞는 종류로 바꾼다. */
function fitType(type: SlideType, slide: { bullets: string[]; chart?: ChartSpec; kpiCards?: KpiCard[] }): SlideType {
  if (type === "chart" && !slide.chart) return slide.bullets.length > 0 ? "content" : "section";
  if (type === "kpi" && !slide.kpiCards) return slide.bullets.length > 0 ? "content" : "section";
  if (["content", "comparison", "summary"].includes(type) && slide.bullets.length === 0) {
    return slide.chart ? "chart" : slide.kpiCards ? "kpi" : "section";
  }
  return type;
}

function hasSlideText(slide: AISlide | GeneratedSlide) {
  return Boolean(
    normalizeText(slide.title) ||
      normalizeText(slide.subtitle) ||
      normalizeBullets(slide.bullets).length > 0 ||
      normalizeKpiCards(slide) ||
      normalizeChart(slide).chart,
  );
}

/**
 * 모델이 준 장을 저장할 모양으로 바꾼다. 받은 내용은 버리지 않고, 받지 않은 내용은 지어내지 않는다.
 * 쓸 수 있는 장이 하나도 없으면 빈 목록을 돌려준다. 장수가 요청과 다를 수 있으니 부르는 쪽에서 알려야 한다.
 */
export function normalizeGeneratedSlides(
  slides: AISlide[] | GeneratedSlide[] | undefined,
  options: NormalizeOptions,
): GeneratedSlide[] {
  const received = (Array.isArray(slides) ? slides : []).filter(
    (slide): slide is AISlide | GeneratedSlide =>
      Boolean(slide && typeof slide === "object" && !Array.isArray(slide)) && hasSlideText(slide),
  );
  const source = options.singleSlide ? received.slice(0, 1) : received;

  const normalized = source.map((slide, index): GeneratedSlide => {
    const isFirst = !options.singleSlide && index === 0;
    const isLast = !options.singleSlide && index > 0 && index === source.length - 1;
    const bullets = normalizeBullets(slide.bullets);
    const { chart, dropped } = normalizeChart(slide);
    const kpiCards = normalizeKpiCards(slide);
    const imagePrompt = normalizeImagePrompt(slide);
    const sourceRefs = normalizeSourceRefs(slide);
    const hasBody = bullets.length > 0 || Boolean(chart) || Boolean(kpiCards);

    let type = normalizeSlideType(slide.type, isFirst ? "title" : isLast ? "summary" : "content");

    // 표지와 마무리 자리를 맞추되, 그 자리에 온 차트·KPI·본문이 사라지면 종류를 그대로 둔다.
    if (isFirst && !hasBody) {
      type = "title";
    } else if (isLast && bullets.length > 0 && type === "content") {
      type = "summary";
    } else if (!options.singleSlide && !isFirst && !isLast && (type === "title" || type === "summary")) {
      type = bullets.length > 0 ? "content" : "section";
    }

    if (!options.blueprintOnly) {
      type = fitType(type, { bullets, chart, kpiCards });
    }

    const showsBullets = getMaxBulletCount(type) > 0;
    const notes = [
      normalizeText(slide.notes),
      // 화면에 요점을 싣지 않는 종류라도 받은 글은 노트에 남긴다.
      !showsBullets && !options.blueprintOnly && bullets.length > 0 ? `화면에 싣지 않은 내용:\n${bullets.join("\n")}` : "",
      dropped.length > 0 ? `값이 없거나 숫자 하나로 읽지 못해 차트에서 뺀 항목: ${dropped.join(", ")}` : "",
    ].filter(Boolean);

    return {
      id: "id" in slide && typeof slide.id === "string" ? slide.id : createSlideId(),
      slideNumber: index + 1,
      type,
      title:
        normalizeText(slide.title) ||
        (isFirst && options.title) ||
        normalizeText(slide.subtitle) ||
        bullets[0] ||
        `슬라이드 ${index + 1}`,
      subtitle: normalizeText(slide.subtitle, isFirst ? options.purpose : "") || undefined,
      bullets: showsBullets ? bullets : [],
      notes: notes.join("\n\n"),
      ...(sourceRefs ? { sourceRefs } : {}),
      ...(imagePrompt ? { imagePrompt } : {}),
      ...("imageData" in slide && slide.imageData ? { imageData: slide.imageData } : {}),
      ...(chart ? { chart } : {}),
      ...(kpiCards ? { kpiCards } : {}),
      ...("textOverlayMode" in slide && slide.textOverlayMode ? { textOverlayMode: true } : {}),
    };
  });

  const split = options.singleSlide ? normalized : splitDenseSlides(normalized);
  return split.map((slide, index) => ({ ...slide, slideNumber: index + 1 }));
}

/** 요청한 장수와 다를 때 화면에 보여 줄 말. 같으면 undefined. */
export function slideCountNotice(requested: number, received: number, actual: number) {
  if (received < requested) {
    return `요청한 ${requested}장 가운데 ${received}장만 받았습니다. 빠진 내용이 없는지 보고, 다시 생성하거나 슬라이드를 추가해 주세요.`;
  }

  if (actual > requested) {
    return `요청한 ${requested}장보다 많은 ${actual}장이 되었습니다. 받은 내용을 지우지 않고 모두 남겼으니 필요 없는 장은 지워 주세요.`;
  }

  return undefined;
}
