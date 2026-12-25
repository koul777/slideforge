import { findUnsupportedNumbers, listSlideNumbers, type SourceNumbers } from "@/lib/source-numbers";
import type { DeckRenderMode, GeneratedSlide, SlideType } from "@/types";

export type DeckQualitySeverity = "good" | "warning" | "critical";

export interface DeckQualityIssue {
  severity: DeckQualitySeverity;
  slideNumber?: number;
  title: string;
  detail: string;
}

export interface DeckQualityAudit {
  score: number;
  grade: "A" | "B" | "C" | "D";
  summary: string;
  strengths: string[];
  issues: DeckQualityIssue[];
  /** issues 맨 앞에 있는, 숫자를 확인하라는 항목 수. 화면에서 줄이지 않고 모두 보여 준다. */
  numberIssueCount?: number;
}

const GENERIC_TITLES = [
  "개요",
  "소개",
  "배경",
  "현황",
  "시장 분석",
  "문제점",
  "해결방안",
  "결론",
  "요약",
  "summary",
  "overview",
  "introduction",
];

function isGenericTitle(title: string) {
  const normalized = title.trim().toLowerCase().replace(/^\d+[.)]\s*/, "");
  return GENERIC_TITLES.some((item) => normalized === item || normalized.includes(`${item} `));
}

function hasEvidenceSignal(text: string) {
  return /근거|출처|원문|자료|데이터|수치|사례|리스크|가정|확인|evidence|source|citation/i.test(text);
}

function uniqueTypes(slides: GeneratedSlide[]) {
  return new Set(slides.map((slide) => slide.type));
}

function countSlidesByType(slides: GeneratedSlide[], type: SlideType) {
  return slides.filter((slide) => slide.type === type).length;
}

function getSlideTextLoad(slide: GeneratedSlide) {
  return [
    slide.title,
    slide.subtitle ?? "",
    ...slide.bullets,
    ...(slide.kpiCards ?? []).flatMap((card) => [card.value, card.label, card.description ?? ""]),
    ...(slide.chart?.labels ?? []),
  ].join("").length;
}

function gradeFromScore(score: number): DeckQualityAudit["grade"] {
  if (score >= 88) {
    return "A";
  }

  if (score >= 74) {
    return "B";
  }

  if (score >= 60) {
    return "C";
  }

  return "D";
}

const listNumbers = (numbers: string[]) =>
  numbers.slice(0, 8).join(", ") + (numbers.length > 8 ? ` 외 ${numbers.length - 8}개` : "");

/** 원문과 대조한다. 원문이 없으면 무엇이 지어낸 값인지 알 수 없으므로 한 번만 알린다. */
function checkNumbers(slides: GeneratedSlide[], source: SourceNumbers | null): DeckQualityIssue[] {
  if (!source) {
    const numbers = listSlideNumbers(slides);
    return numbers.length === 0
      ? []
      : [{
          severity: "warning",
          title: "출처를 확인할 숫자",
          detail: `원문 없이 주제만으로 만든 자료입니다. ${listNumbers(numbers)}의 출처를 직접 확인해 주세요.`,
        }];
  }

  return findUnsupportedNumbers(slides, source).map(({ slideNumber, numbers }) => ({
    severity: "critical",
    slideNumber,
    title: "원문에 없는 숫자",
    detail: `원문에서 찾지 못한 숫자: ${listNumbers(numbers)}. 직접 계산하거나 적은 값이 아니면 고쳐 주세요.`,
  }));
}

function pushIssue(
  issues: DeckQualityIssue[],
  issue: DeckQualityIssue,
) {
  issues.push(issue);
}

export function auditDeckQuality(
  slides: GeneratedSlide[],
  deckRenderMode: DeckRenderMode,
  /** 원문에서 모은 숫자. 원문이 없으면 null, 대조하지 않으려면 생략한다. */
  source?: SourceNumbers | null,
): DeckQualityAudit {
  const issues: DeckQualityIssue[] = source === undefined ? [] : checkNumbers(slides, source);
  const numberIssueCount = issues.length;
  const strengths: string[] = [];

  if (slides.length === 0) {
    return {
      score: 0,
      grade: "D",
      summary: "검토할 슬라이드가 없습니다.",
      strengths: [],
      issues: [
        {
          severity: "critical",
          title: "슬라이드 없음",
          detail: "먼저 슬라이드를 생성해야 품질을 검토할 수 있습니다.",
        },
      ],
    };
  }

  const first = slides[0];
  const last = slides[slides.length - 1];

  if (first.type !== "title") {
    pushIssue(issues, {
      severity: "warning",
      slideNumber: first.slideNumber,
      title: "표지 슬라이드 구조",
      detail: "첫 장은 발표의 맥락을 보여주는 title 타입이 가장 안정적입니다.",
    });
  } else {
    strengths.push("표지에서 덱의 목적을 먼저 열고 있습니다.");
  }

  if (last.type !== "summary") {
    pushIssue(issues, {
      severity: "warning",
      slideNumber: last.slideNumber,
      title: "마무리 슬라이드 구조",
      detail: "마지막 장은 핵심 결론과 다음 액션을 정리하는 summary 타입이 좋습니다.",
    });
  } else {
    strengths.push("마지막 장이 요약/결론 구조로 닫힙니다.");
  }

  const typeCount = uniqueTypes(slides).size;
  const sourceRefCount = slides.filter((slide) => slide.sourceRefs?.length).length;
  const contentLikeCount =
    countSlidesByType(slides, "content") +
    countSlidesByType(slides, "image_content");

  if (typeCount < Math.min(4, slides.length)) {
    pushIssue(issues, {
      severity: "warning",
      title: "레이아웃 다양성 부족",
      detail: "Genspark/NotebookLM급 덱은 title, section, content, comparison, chart/KPI, summary가 섞여야 덜 템플릿처럼 보입니다.",
    });
  } else {
    strengths.push("여러 슬라이드 타입을 섞어 단조로움을 줄였습니다.");
  }

  if (slides.length >= 6 && contentLikeCount / slides.length > 0.7) {
    pushIssue(issues, {
      severity: "warning",
      title: "콘텐츠 카드 반복 과다",
      detail: "content 카드가 70%를 넘으면 덱이 템플릿처럼 보입니다. comparison, chart, KPI, section 슬라이드를 섞어 리듬을 만들어 주세요.",
    });
  }

  if (countSlidesByType(slides, "chart") + countSlidesByType(slides, "kpi") === 0 && slides.length >= 8) {
    pushIssue(issues, {
      severity: "warning",
      title: "데이터 시각화 부족",
      detail: "8장 이상 덱에는 chart 또는 KPI 슬라이드가 최소 1장 있으면 더 업무용 결과물처럼 보입니다.",
    });
  }

  if (sourceRefCount > 0) {
    strengths.push("슬라이드별 근거 힌트를 보존하고 있습니다.");

    if (sourceRefCount / slides.length < 0.6) {
      pushIssue(issues, {
        severity: "warning",
        title: "근거 힌트 커버리지 부족",
        detail: "sourceRefs가 일부 슬라이드에만 있습니다. 자료 기반 덱은 주요 본문 슬라이드마다 파일, 섹션, 표 이름 같은 출처 힌트를 남기는 편이 좋습니다.",
      });
    }
  }

  slides.forEach((slide) => {
    const title = slide.title.trim();
    const subtitle = slide.subtitle?.trim() ?? "";
    const bullets = slide.bullets.filter(Boolean);
    const notes = slide.notes.trim();

    if (!title || title.length < 8 || isGenericTitle(title)) {
      pushIssue(issues, {
        severity: "critical",
        slideNumber: slide.slideNumber,
        title: "액션 타이틀 약함",
        detail: "제목은 '시장 분석' 같은 라벨보다 결론형 문장이어야 합니다.",
      });
    }

    if (title.length > 58) {
      pushIssue(issues, {
        severity: "warning",
        slideNumber: slide.slideNumber,
        title: "제목 과밀",
        detail: "제목은 한 문장 결론으로 쓰되 58자 안팎으로 줄여야 미리보기와 PPTX에서 안정적입니다.",
      });
    }

    if (
      !["title", "section"].includes(slide.type) &&
      subtitle.length < 18
    ) {
      pushIssue(issues, {
        severity: "warning",
        slideNumber: slide.slideNumber,
        title: "맥락 문장 부족",
        detail: "본문 슬라이드는 subtitle에 중요 메시지 1문장을 넣어 주면 NotebookLM식 설명력이 생깁니다.",
      });
    }

    if (["content", "image_content", "comparison", "summary"].includes(slide.type)) {
      if (bullets.length < 3) {
        pushIssue(issues, {
          severity: "critical",
          slideNumber: slide.slideNumber,
          title: "본문 정보량 부족",
          detail: "카드/본문 슬라이드에는 핵심 포인트가 최소 3개는 있어야 합니다.",
        });
      }

      const tooLong = bullets.filter((bullet) => bullet.length > 105);

      if (tooLong.length > 0) {
        pushIssue(issues, {
          severity: "warning",
          slideNumber: slide.slideNumber,
          title: "본문 문장 과밀",
          detail: "긴 bullet은 카드 안에서 작아지므로 105자 이하로 나누는 편이 안정적입니다.",
        });
      }

      if (getSlideTextLoad(slide) > 560) {
        pushIssue(issues, {
          severity: "warning",
          slideNumber: slide.slideNumber,
          title: "PPTX 카드 과밀",
          detail: "제목, 부제, 본문의 총량이 많아 내보내기 시 글자가 작아질 수 있습니다. 메시지를 둘로 나누거나 상세 설명은 notes로 옮기는 편이 좋습니다.",
        });
      }
    }

    if (slide.type === "chart" && (!slide.chart || slide.chart.labels.length < 2)) {
      pushIssue(issues, {
        severity: "critical",
        slideNumber: slide.slideNumber,
        title: "차트 데이터 부족",
        detail: "chart 타입에는 편집 가능한 라벨과 값이 최소 2개 이상 필요합니다.",
      });
    }

    if (slide.type === "kpi" && (!slide.kpiCards || slide.kpiCards.length < 3)) {
      pushIssue(issues, {
        severity: "critical",
        slideNumber: slide.slideNumber,
        title: "KPI 카드 부족",
        detail: "KPI 슬라이드는 3개 이상의 지표 카드가 있어야 임원 보고서처럼 보입니다.",
      });
    }

    if (!notes || notes.length < 24 || (!hasEvidenceSignal(notes) && !slide.sourceRefs?.length)) {
      pushIssue(issues, {
        severity: "warning",
        slideNumber: slide.slideNumber,
        title: "발표자 노트/근거 부족",
        detail: "노트에는 출처, 원문 근거, 가정, 리스크 중 하나가 들어가야 검증 가능한 덱이 됩니다.",
      });
    }

    if (deckRenderMode === "image-deck") {
      const prompt = slide.imagePrompt ?? "";

      if (!/(22|READABILITY|readable|large card body)/i.test(prompt)) {
        pushIssue(issues, {
          severity: "warning",
          slideNumber: slide.slideNumber,
          title: "이미지 텍스트 가독성 지시 부족",
          detail: "이미지 프롬프트에 큰 카드 본문과 작은 글자 금지 지시가 있어야 결과가 안정적입니다.",
        });
      }
    }
  });

  const penalty = issues.reduce((sum, issue) => {
    return sum + (issue.severity === "critical" ? 9 : 4);
  }, 0);
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const grade = gradeFromScore(score);
  const criticalCount = issues.filter((issue) => issue.severity === "critical").length;
  const warningCount = issues.length - criticalCount;
  const summary =
    issues.length === 0
      ? "프로 덱 기준을 충족합니다."
      : `수정 우선 ${criticalCount}개, 보완 ${warningCount}개가 있습니다.`;

  return {
    score,
    grade,
    summary,
    strengths: strengths.slice(0, 4),
    issues,
    numberIssueCount,
  };
}
