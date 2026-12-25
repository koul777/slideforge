export type SlideStep = 1 | 2 | 3 | 4;

export type InputMode = "ai-generate" | "direct-text";

/** 로컬 CLI 구독 로그인을 사용하는 텍스트 생성 공급자 */
export type AIProvider = "codex" | "claude-code";

export type Tone = "business" | "casual" | "academic" | "minimal";

/** 발표자 슬라이드 vs 상세 덱 */
export type DeckFormat = "presenter" | "detailed";

/** 비주얼 스타일 프리셋 */
export type VisualStyle = "professional" | "creative" | "bold-playful" | "minimal";

/** 빠른 생성 vs 아웃라인 승인 후 생성 */
export type GenerationMode = "quick" | "guide";

/** editable=네이티브 텍스트·차트 / image-deck=ChatGPT 이미지 풀슬라이드+텍스트 오버레이 */
export type DeckRenderMode = "editable" | "image-deck";

export type ThemeId =
  | "modern-dark"
  | "clean-white"
  | "gradient-blue"
  | "nature-green"
  | "corporate-navy"
  | "creative-coral";

export type FontOption = "Pretendard" | "Noto Sans KR" | "IBM Plex Sans KR";

export type SlideType =
  | "title"
  | "content"
  | "section"
  | "comparison"
  | "summary"
  | "image_content"
  | "chart"
  | "kpi";

export interface OutlineSlide {
  slideNumber: number;
  type: SlideType;
  title: string;
  summary: string;
}

export type ChartType = "bar" | "line" | "pie" | "doughnut";

export interface ChartSpec {
  chartType: ChartType;
  labels: string[];
  values: number[];
  unit?: string;
}

export interface KpiCard {
  value: string;
  label: string;
  description?: string;
}

export type ExportSlideSize = "wide" | "standard";

export type ExportFormat = "pptx" | "pdf";

export type ThemeStyleVariant =
  | "focus"
  | "editorial"
  | "stack"
  | "organic"
  | "executive"
  | "playful";

export interface GeneratedSlide {
  id: string;
  slideNumber: number;
  type: SlideType;
  title: string;
  subtitle?: string;
  bullets: string[];
  notes: string;
  sourceRefs?: string[];
  imagePrompt?: string;
  imageData?: string;
  /** true면 이미지는 배경만, 제목·bullet은 편집 가능한 텍스트 레이어로 표시 */
  textOverlayMode?: boolean;
  chart?: ChartSpec;
  kpiCards?: KpiCard[];
}

export interface AISlide {
  slideNumber: number;
  type: SlideType;
  title: string;
  subtitle?: string;
  bullets?: string[];
  notes?: string;
  sourceRefs?: string[];
  imagePrompt?: string;
  chartType?: ChartType | "none";
  chartLabels?: string[];
  chartValues?: number[];
  kpiCards?: KpiCard[];
}

export interface GenerateSlidesRequest {
  aiProvider?: AIProvider;
  inputMode: InputMode;
  title: string;
  purpose: string;
  tone: Tone;
  slideCount: number;
  content: string;
  theme: ThemeId;
  font: FontOption;
  deckFormat?: DeckFormat;
  visualStyle?: VisualStyle;
  generationMode?: GenerationMode;
  deckRenderMode?: DeckRenderMode;
  stylePrompt?: string;
  approvedOutline?: OutlineSlide[];
}

export interface GenerateOutlineRequest {
  aiProvider?: AIProvider;
  inputMode: InputMode;
  title: string;
  purpose: string;
  tone: Tone;
  slideCount: number;
  content: string;
  theme?: ThemeId;
  font?: FontOption;
  deckFormat?: DeckFormat;
  visualStyle?: VisualStyle;
  deckRenderMode?: DeckRenderMode;
  stylePrompt?: string;
}

export interface GenerateOutlineResponse {
  outline: OutlineSlide[];
  /** 요청한 장수와 다르게 받았을 때 알리는 말 */
  notice?: string;
}

export interface GenerateSlidesResponse {
  slides: GeneratedSlide[];
  /** 요청한 장수와 다르게 받았을 때 알리는 말 */
  notice?: string;
}

export interface ExportPptxRequest {
  slides: GeneratedSlide[];
  theme: ThemeId;
  font: FontOption;
  title: string;
  fileName?: string;
  slideSize?: ExportSlideSize;
  includeNotes?: boolean;
  embedFonts?: boolean;
  deckRenderMode?: DeckRenderMode;
}

export interface SlideWizardData {
  currentStep: SlideStep;
  aiProvider: AIProvider;
  inputMode: InputMode;
  title: string;
  purpose: string;
  tone: Tone;
  slideCount: number;
  content: string;
  /** YouTube 등 외부 소스 URL (자막 추출용) */
  sourceUrl: string;
  theme: ThemeId;
  font: FontOption;
  deckFormat: DeckFormat;
  visualStyle: VisualStyle;
  generationMode: GenerationMode;
  deckRenderMode: DeckRenderMode;
  stylePrompt: string;
  /** 브랜드 Skill 프리셋 ID (builtin 또는 upload-*) */
  brandPresetId: string | null;
  outline: OutlineSlide[];
  outlineApproved: boolean;
  slides: GeneratedSlide[];
  selectedSlideIndex: number;
  isGenerating: boolean;
}

export interface FactCheckResult {
  warnings: string[];
  suggestions: string[];
  confidence: "high" | "medium" | "low";
}

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  surfaceClass: string;
  panelClass: string;
  accentClass: string;
  titleClass: string;
  bodyClass: string;
  styleVariant: ThemeStyleVariant;
  sampleEyebrow: string;
  sampleTitle: string;
  sampleBody: string;
  sampleBullets: [string, string, string];
}

export const stepLabels: Array<{ step: SlideStep; label: string; caption: string }> = [
  { step: 1, label: "기본 설정", caption: "주제와 분량" },
  { step: 2, label: "콘텐츠", caption: "내용 · 이미지 지시" },
  { step: 3, label: "생성 · 내보내기", caption: "프롬프트 · 이미지" },
];

export const inputModeLabels: Record<InputMode, string> = {
  "ai-generate": "AI 생성 모드",
  "direct-text": "직접 텍스트 입력",
};

export const inputModeDescriptions: Record<InputMode, string> = {
  "ai-generate": "주제만 정하면 생성형 AI가 발표 콘텐츠를 스스로 기획하고 PPT 구조로 만듭니다.",
  "direct-text": "붙여 넣은 텍스트를 근거로 슬라이드 구조를 정리하고 PPT로 변환합니다.",
};

export const toneLabels: Record<Tone, string> = {
  business: "비즈니스",
  casual: "캐주얼",
  academic: "아카데믹",
  minimal: "미니멀",
};

export const deckFormatLabels: Record<DeckFormat, string> = {
  presenter: "발표자 슬라이드",
  detailed: "상세 덱",
};

export const deckFormatDescriptions: Record<DeckFormat, string> = {
  presenter: "텍스트 최소, 비주얼 중심. 말하면서 보여줄 발표용.",
  detailed: "bullet·설명이 풍부한 독립 문서형 슬라이드.",
};

export const visualStyleLabels: Record<VisualStyle, string> = {
  professional: "프로페셔널",
  creative: "크리에이티브",
  "bold-playful": "볼드·플레이풀",
  minimal: "미니멀 비주얼",
};

export const visualStyleDescriptions: Record<VisualStyle, string> = {
  professional: "코퍼레이트·임원 보고용 정제된 일러스트.",
  creative: "풀비주얼·포스터형 슬라이드, 에디토리얼 아트 디렉션.",
  "bold-playful": "선명한 컬러·에너지 있는 교육·피치용.",
  minimal: "여백·선·기하학 위주의 절제된 비주얼.",
};

export const generationModeLabels: Record<GenerationMode, string> = {
  quick: "빠른 생성",
  guide: "가이드 모드",
};

export const generationModeDescriptions: Record<GenerationMode, string> = {
  quick: "한 번에 전체 슬라이드를 생성합니다.",
  guide: "아웃라인을 먼저 보여주고 승인 후 슬라이드를 만듭니다.",
};

export const deckRenderModeLabels: Record<DeckRenderMode, string> = {
  editable: "편집형 PPT",
  "image-deck": "AI 이미지 덱",
};

export const deckRenderModeDescriptions: Record<DeckRenderMode, string> = {
  editable: "텍스트·차트·KPI를 PowerPoint에서 직접 편집할 수 있는 구조형 슬라이드.",
  "image-deck":
    "ChatGPT 이미지가 슬라이드 디자인과 텍스트를 직접 작성하고, 생성 후 앱에 텍스트를 가져옵니다.",
};

export const slideTypeLabels: Record<SlideType, string> = {
  title: "타이틀",
  content: "콘텐츠",
  section: "섹션",
  comparison: "비교",
  summary: "요약",
  image_content: "이미지+텍스트",
  chart: "차트",
  kpi: "KPI",
};

export const exportFormatLabels: Record<ExportFormat, string> = {
  pptx: "PowerPoint (.pptx)",
  pdf: "PDF (.pdf)",
};

export const exportFormatOptions: Array<{ value: ExportFormat; label: string }> = [
  { value: "pptx", label: "PowerPoint (.pptx)" },
  { value: "pdf", label: "PDF (.pdf)" },
];

export const exportSlideSizeLabels: Record<ExportSlideSize, string> = {
  wide: "와이드스크린 16:9",
  standard: "표준 4:3",
};

export const exportSlideSizeOptions: Array<{ value: ExportSlideSize; label: string }> = [
  { value: "wide", label: "와이드스크린 16:9" },
  { value: "standard", label: "표준 4:3" },
];

export const toneOptions: Array<{
  value: Tone;
  label: string;
  description: string;
}> = [
  {
    value: "business",
    label: "비즈니스",
    description: "보고, 제안, 임원 브리핑에 맞는 단정하고 설득력 있는 문체입니다.",
  },
  {
    value: "casual",
    label: "캐주얼",
    description: "공유 세션이나 교육 발표에 어울리는 친근하고 유연한 톤입니다.",
  },
  {
    value: "academic",
    label: "아카데믹",
    description: "근거와 구조를 강조하는 연구·분석형 발표에 적합한 톤입니다.",
  },
  {
    value: "minimal",
    label: "미니멀",
    description: "짧고 명료한 문장으로 핵심 메시지를 또렷하게 보여주는 톤입니다.",
  },
];

export const fontOptions: FontOption[] = ["Pretendard", "Noto Sans KR", "IBM Plex Sans KR"];

export const fontFamilyMap: Record<FontOption, string> = {
  Pretendard:
    '"Pretendard Variable", "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", system-ui, sans-serif',
  "Noto Sans KR":
    '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif',
  "IBM Plex Sans KR":
    '"IBM Plex Sans KR", "Noto Sans KR", "Apple SD Gothic Neo", system-ui, sans-serif',
};

export const themeOptions: ThemeOption[] = [
  {
    id: "modern-dark",
    name: "모던 다크",
    description: "강한 대비와 묵직한 분위기로 핵심 메시지를 선명하게 강조합니다.",
    surfaceClass: "bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800",
    panelClass: "bg-white/10",
    accentClass: "bg-cyan-400",
    titleClass: "text-white",
    bodyClass: "text-slate-300",
    styleVariant: "focus",
    sampleEyebrow: "Vision Deck",
    sampleTitle: "핵심 메시지를 전면에 세우는 고대비 프레젠테이션",
    sampleBody: "전략, 혁신, AI 도입 발표처럼 방향성과 집중력이 중요한 장면에 적합합니다.",
    sampleBullets: ["강한 대비", "짧은 헤드라인", "임팩트 있는 전개"],
  },
  {
    id: "clean-white",
    name: "클린 화이트",
    description: "문서형 레이아웃과 안정적인 여백으로 보고서 같은 인상을 만듭니다.",
    surfaceClass: "bg-gradient-to-br from-white via-slate-50 to-slate-100",
    panelClass: "bg-slate-900/5",
    accentClass: "bg-slate-900",
    titleClass: "text-slate-900",
    bodyClass: "text-slate-600",
    styleVariant: "editorial",
    sampleEyebrow: "Board Brief",
    sampleTitle: "보고서처럼 정돈된 문서형 슬라이드",
    sampleBody: "임원 보고, 조직 현황 정리, 정책 브리프 같은 발표에 잘 어울립니다.",
    sampleBullets: ["차분한 구조", "안정적인 여백", "문서형 톤"],
  },
  {
    id: "gradient-blue",
    name: "그래디언트 블루",
    description: "밝은 에너지와 속도감을 살린 테마로 제품·서비스 소개에 적합합니다.",
    surfaceClass: "bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700",
    panelClass: "bg-white/15",
    accentClass: "bg-cyan-200",
    titleClass: "text-white",
    bodyClass: "text-blue-100",
    styleVariant: "stack",
    sampleEyebrow: "Product Launch",
    sampleTitle: "속도감 있는 소개와 전개를 위한 블루 톤",
    sampleBody: "신규 서비스, 프로젝트 소개, 기능 브리핑처럼 역동적인 발표에 어울립니다.",
    sampleBullets: ["밝은 블루 그라데이션", "가벼운 카드형 구성", "활기 있는 분위기"],
  },
  {
    id: "nature-green",
    name: "네이처 그린",
    description: "부드러운 색감과 안정적인 흐름으로 HR, ESG, 문화 주제에 잘 맞습니다.",
    surfaceClass: "bg-gradient-to-br from-emerald-700 via-green-700 to-lime-600",
    panelClass: "bg-white/12",
    accentClass: "bg-lime-200",
    titleClass: "text-white",
    bodyClass: "text-emerald-50",
    styleVariant: "organic",
    sampleEyebrow: "Impact Story",
    sampleTitle: "사람과 변화 이야기를 부드럽게 전하는 테마",
    sampleBody: "조직문화, 변화관리, 지속가능성 발표처럼 스토리 흐름이 중요한 발표에 적합합니다.",
    sampleBullets: ["부드러운 색감", "유연한 흐름", "따뜻한 인상"],
  },
  {
    id: "corporate-navy",
    name: "코퍼레이트 네이비",
    description: "중후한 네이비와 골드 포인트로 경영진 보고용 분위기를 만듭니다.",
    surfaceClass: "bg-gradient-to-br from-slate-950 via-blue-950 to-slate-800",
    panelClass: "bg-white/10",
    accentClass: "bg-amber-300",
    titleClass: "text-white",
    bodyClass: "text-slate-300",
    styleVariant: "executive",
    sampleEyebrow: "Executive Review",
    sampleTitle: "중후한 무드로 신뢰감을 주는 브리핑 테마",
    sampleBody: "성과 리뷰, 경영 현황, 중간 보고처럼 포멀한 발표에 잘 맞습니다.",
    sampleBullets: ["신뢰감 있는 톤", "정제된 구조", "임원 보고형 분위기"],
  },
  {
    id: "creative-coral",
    name: "크리에이티브 코랄",
    description: "선명한 코랄과 밝은 무드로 아이디어 피치나 워크숍 발표를 살립니다.",
    surfaceClass: "bg-gradient-to-br from-rose-400 via-orange-400 to-amber-300",
    panelClass: "bg-white/20",
    accentClass: "bg-slate-900",
    titleClass: "text-slate-950",
    bodyClass: "text-slate-800",
    styleVariant: "playful",
    sampleEyebrow: "Creative Pitch",
    sampleTitle: "아이디어와 에너지를 강조하는 밝은 프레젠테이션",
    sampleBody: "교육, 워크숍, 캠페인 제안처럼 분위기와 호흡이 중요한 발표에 적합합니다.",
    sampleBullets: ["밝은 컬러", "가벼운 리듬", "아이디어 중심"],
  },
];
