import type { DeckFormat, DeckRenderMode, ThemeId, Tone, VisualStyle } from "@/types";

export interface DeckTemplate {
  id: string;
  name: string;
  description: string;
  theme: ThemeId;
  tone: Tone;
  deckFormat: DeckFormat;
  visualStyle: VisualStyle;
  deckRenderMode: DeckRenderMode;
  stylePrompt: string;
  suggestedSlideCount: number;
}

function lockDesign(...rules: string[]) {
  return [
    "DESIGN SYSTEM LOCK: 선택한 디자인을 덱 전체에 일관되게 적용한다.",
    "마스터 규칙: 표지, 섹션, 본문, 비교, 차트/KPI, 요약이 같은 색상/서체/카드 반경/간격 문법을 공유한다.",
    "슬라이드마다 디자인을 새로 발명하지 말고, 선택한 마스터 안에서 레이아웃만 바꾼다.",
    "결과물 기준: Genspark/NotebookLM급으로 큰 액션 타이틀, 읽히는 본문, 정렬된 카드/차트, 충분한 여백을 유지한다.",
    ...rules,
  ].join(" ");
}

export const deckTemplates: DeckTemplate[] = [
  {
    id: "executive-analytics",
    name: "Executive Analytics",
    description: "화이트 캔버스, 블루 데이터 카드, 임원용 차트·KPI 중심",
    theme: "clean-white",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "editable",
    stylePrompt: lockDesign(
      "Palette: white #FFFFFF, ink #102033, cobalt #2563EB, cyan #06B6D4, success green #16A34A.",
      "Layout family: dashboard title, 2x2 insight cards, native bar/pie charts, KPI strip, clean appendix notes.",
      "Typography: strong 34-40pt action title, 16-19pt body, 13-14pt labels; never shrink body below readable size.",
      "Use chart or KPI when the source has numbers; otherwise use evidence cards with clear labels.",
    ),
    suggestedSlideCount: 10,
  },
  {
    id: "consulting-brief",
    name: "Consulting Brief",
    description: "네이비 포인트, 문제→근거→권고안 흐름의 컨설팅 덱",
    theme: "corporate-navy",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "editable",
    stylePrompt: lockDesign(
      "Palette: navy #0B1F3A, paper #F8FAFC, gold #D6A84F, blue #2F6BFF.",
      "Layout family: executive title, section divider with chapter number, issue tree, before/after comparison, recommendation matrix.",
      "Every slide needs a top-line answer first; use evidence labels and short footnotes in notes/sourceRefs.",
      "Avoid decorative dark blocks on every page; dense content pages should use paper background with navy/gold accents.",
    ),
    suggestedSlideCount: 12,
  },
  {
    id: "editorial-report",
    name: "Editorial Report",
    description: "문서형 리포트, 넓은 여백, 얇은 라인과 정돈된 표 구조",
    theme: "clean-white",
    tone: "academic",
    deckFormat: "detailed",
    visualStyle: "minimal",
    deckRenderMode: "editable",
    stylePrompt: lockDesign(
      "Palette: warm white #FAFAF9, ink #111827, slate #64748B, blue #2563EB, green #16A34A.",
      "Layout family: editorial title, section essay, 2-column evidence cards, compact table-like bullets, summary checklist.",
      "Use restrained lines, small eyebrow labels, and consistent 8px card radius; no heavy gradients.",
      "Detailed slides may carry 4-6 bullets, but split into cards or columns so exported PPT remains readable.",
    ),
    suggestedSlideCount: 15,
  },
  {
    id: "product-launch",
    name: "Product Launch",
    description: "밝은 블루 그래디언트, 제품 가치·기능·CTA 중심",
    theme: "gradient-blue",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "creative",
    deckRenderMode: "editable",
    stylePrompt: lockDesign(
      "Palette: blue #2563EB, cyan #22D3EE, indigo #4F46E5, white #FFFFFF.",
      "Layout family: hero opener, value proposition cards, feature grid, customer journey strip, launch CTA.",
      "Use product-screen or interface metaphors in image prompts; editable slides use native cards and accent bands.",
      "Keep copy sharp: problem, solution, proof, rollout, next action.",
    ),
    suggestedSlideCount: 9,
  },
  {
    id: "learning-workshop",
    name: "Learning Workshop",
    description: "밝은 코랄, 교육·워크숍용 단계/질문/실습 카드",
    theme: "creative-coral",
    tone: "casual",
    deckFormat: "presenter",
    visualStyle: "bold-playful",
    deckRenderMode: "editable",
    stylePrompt: lockDesign(
      "Palette: coral #F97316, rose #FB7185, amber #FBBF24, ink #111827.",
      "Layout family: module opener, 3-step strip, question cards, practice checklist, recap tiles.",
      "Use friendly icon badges and high contrast; playful does not mean cluttered.",
      "Each lesson slide should state the concept, show an example, and end with an action or check.",
    ),
    suggestedSlideCount: 12,
  },
  {
    id: "impact-story",
    name: "Impact Story",
    description: "그린·화이트 기반 HR/ESG/변화관리 스토리 덱",
    theme: "nature-green",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "editable",
    stylePrompt: lockDesign(
      "Palette: emerald #047857, lime #84CC16, warm white #F8FAF5, ink #17221A.",
      "Layout family: human-centered opener, change journey timeline, stakeholder cards, risk/response matrix, action roadmap.",
      "Use calm organic accents and people/process metaphors; avoid stock-photo corporate handshake imagery.",
      "Balance empathy with execution: every story slide needs a decision or behavior change.",
    ),
    suggestedSlideCount: 10,
  },
];

export const imageDeckTemplates: DeckTemplate[] = [
  {
    id: "genspark-workspace",
    name: "Genspark Workspace",
    description: "화이트 UI형 캔버스, 구조화된 카드·차트, 실제 업무용 AI 슬라이드 느낌",
    theme: "clean-white",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "image-deck",
    stylePrompt: lockDesign(
      "Image style: polished AI slide workspace output, white canvas, crisp cobalt accents, clean cards, native-looking charts.",
      "Every slide must look like one page from the same premium template gallery.",
      "Use large Korean typography, 3-5 visible content zones, and source/evidence micro-labels only when readable.",
      "No tiny text, no random clip art, no one-word title slides.",
    ),
    suggestedSlideCount: 10,
  },
  {
    id: "cinematic-keynote",
    name: "Cinematic Keynote",
    description: "풀비주얼 표지와 강한 메타포, 키노트 발표용 이미지 덱",
    theme: "modern-dark",
    tone: "minimal",
    deckFormat: "presenter",
    visualStyle: "creative",
    deckRenderMode: "image-deck",
    stylePrompt: lockDesign(
      "Image style: premium keynote, dramatic but clean dark canvas, cyan/gold accent lighting, abstract product or strategy metaphors.",
      "Use full-bleed hero imagery only on title/section slides; content slides use bright readable cards over calm backgrounds.",
      "Keep a consistent visual motif across slides: one geometry family, one icon style, one lighting style.",
    ),
    suggestedSlideCount: 9,
  },
  {
    id: "visual-consulting",
    name: "Visual Consulting",
    description: "전략 컨설팅식 분석표·비교표·권고안 이미지를 한 톤으로",
    theme: "corporate-navy",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "image-deck",
    stylePrompt: lockDesign(
      "Image style: top-tier consulting presentation, paper-white slides, navy/gold accents, precise grids and analysis boxes.",
      "Use issue trees, 2x2 matrices, roadmap lanes, and executive KPI strips.",
      "All Korean text must be rendered exactly and large enough to read in preview.",
    ),
    suggestedSlideCount: 12,
  },
  {
    id: "product-story",
    name: "Product Story",
    description: "제품·서비스 피치용 포스터형 그래픽과 UI 카드",
    theme: "gradient-blue",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "creative",
    deckRenderMode: "image-deck",
    stylePrompt: lockDesign(
      "Image style: modern SaaS launch deck, bright blue/cyan gradients used sparingly, crisp interface cards, product-screen metaphors.",
      "Slide rhythm: problem, insight, solution, feature proof, customer value, rollout CTA.",
      "Use no fake logos; if product imagery is missing, use abstract UI panels and diagrams.",
    ),
    suggestedSlideCount: 8,
  },
  {
    id: "workshop-visual",
    name: "Workshop Visual",
    description: "교육·강의용 친근한 아이콘, 실습 카드, 단계형 시각화",
    theme: "creative-coral",
    tone: "casual",
    deckFormat: "presenter",
    visualStyle: "bold-playful",
    deckRenderMode: "image-deck",
    stylePrompt: lockDesign(
      "Image style: bright facilitation deck, coral/amber accents, friendly but professional flat icons, large exercise cards.",
      "Use module dividers, concept cards, examples, practice steps, and recap tiles.",
      "No childish clip art; keep alignment and typography polished.",
    ),
    suggestedSlideCount: 12,
  },
  {
    id: "impact-visual",
    name: "Impact Visual",
    description: "HR/ESG/변화관리용 따뜻한 그린 일러스트와 로드맵",
    theme: "nature-green",
    tone: "business",
    deckFormat: "presenter",
    visualStyle: "professional",
    deckRenderMode: "image-deck",
    stylePrompt: lockDesign(
      "Image style: calm impact report deck, emerald/lime accents, warm white cards, clean people/process illustrations.",
      "Use journey maps, stakeholder grids, risk-response cards, and action roadmap slides.",
      "Keep empathy visual but business-readable; avoid sentimental stock-photo style.",
    ),
    suggestedSlideCount: 10,
  },
];

export function getDeckTemplate(id: string) {
  return [...deckTemplates, ...imageDeckTemplates].find((template) => template.id === id);
}

export function getTemplatesForRenderMode(mode: DeckRenderMode) {
  return mode === "image-deck" ? imageDeckTemplates : deckTemplates;
}
