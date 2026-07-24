import type { SlideType, ThemeId, VisualStyle } from "@/types";

/**
 * Content-adaptive layout + non-negotiable cleanliness floor.
 * User reference slides = minimum "clean" quality bar, not a fixed template to copy.
 */

/** 최소 깔끔함 기준 — 예시 이미지가 보여준 품질 하한선 (레이아웃·색상 강제 아님) */
export const CLEANLINESS_QUALITY_FLOOR = `
### NON-NEGOTIABLE CLEANLINESS FLOOR (minimum quality — every slide)
The reference standard is **polished, readable, well-organized** — like a good ChatGPT chat slide.
Color (light/dark) and layout (grid, split, hero) vary by content — but cleanliness never drops below this:

1. **Hierarchy** — clear title → subhead → body zones; viewer knows what to read first
2. **Alignment** — elements snap to a grid; equal card sizes; consistent gutters (16–24px feel)
3. **Spacing** — generous padding inside boxes; nothing cramped or touching edges
4. **Typography** — Pretendard/Noto Sans Korean, even weights, high contrast, zero garbled or misspelled characters
5. **Structure** — lists use numbered badges or bullets; related items grouped in cards or columns
6. **Icons** — simple flat icons that match meaning (optional but if used, consistent style)
7. **Integrity** — full 16:9 canvas visible, 7% safe margins, NO cropped text, NO overlapping lines, NO duplicate sentences
8. **Restraint** — no clip art, stock handshakes, neon gradients, decorative clutter, watermarks
9. **Color** — use **2~3 saturated accent hex colors** (blue, green, gold, teal, coral) on cards, icons, headers, borders. FORBIDDEN: washed-out **achromatic / grayscale-only** slides unless user explicitly chose minimal style

**READABILITY (equally important):** Korean text must remain readable in a slide preview — title + intro + 3~6 card items, each with a clear title and 2~3 wrapped body lines. Achieve density with better grouping and fewer cards when needed, NOT tiny captions. FORBIDDEN: one tiny sentence at the top of a large empty card.
`.trim();

/** GPT 텍스트 단계 — designSystem / imagePrompt 작성용 (영문) */
export const DESIGN_SYSTEM_AUTHORING_GUIDE = `
${CLEANLINESS_QUALITY_FLOOR}

### Layout: content-driven (not one fixed template)
Pick layout and palette from what each slide communicates. User theme is a hint.
Before DESIGN block, include: "CONTENT ROLE: [brief]" and "LAYOUT PATTERN: [zones with %]".

Examples (pick what fits — do not force one style on the whole deck):
- Feature/capability list → numbered card grid
- Process/how-to → step strip or timeline
- Comparison → two equal columns
- Data/metrics → stat blocks or clean infographic
- Story → text + illustration split
- Section break → large chapter title, minimal text

**designSystem (5~8 sentences):** shared font family, icon style, spacing rhythm, and the cleanliness floor above. Note which palette moods fit which content types — hex examples welcome.

**Each imagePrompt structure (English):**

CONTENT ROLE: [what this slide communicates]
LAYOUT PATTERN: [grid zones with %]

DESIGN:
- BACKGROUND, TYPOGRAPHY, LAYOUT, COMPONENTS, MEDIUM, ACCENT USAGE, AVOID

Render this Korean text exactly:
- Include **substantive content** — title, subtitle/intro, and **all bullets** from JSON, placed in layout zones (HEADER, INTRO, CARD 1…N, FOOTER rows)
- Feature/list slides: usually **3~6 cards**, each with **title (≤18 chars) + body (2~3 wrapped lines, ≤70 chars)** — render full meaning, do not omit bullets
- Typography scale in DESIGN block: headline ~34–44pt feel, card title ~22–26pt, card body ~22–26pt — body text must be readable in the preview
- Copy spelling verbatim in 「」 — no paraphrase
- If text is long, split it across fewer/larger cards or move detail to notes — never solve layout by making card text tiny
`.trim();

/** OpenAI §4.10 — productivity / slide image constraints */
export const OPENAI_SLIDE_ARTIFACT_RULES = [
  "Deliverable: one finished 16:9 landscape presentation slide image with all text rendered inside.",
  "Must meet cleanliness floor: aligned grid, clear hierarchy, generous padding, legible Korean, no overlap or crop.",
  "Layout follows slide content; include real text structured by zones (header, cards, body, footer as needed).",
  "quality=high for Korean text, multiple cards, or chart labels; never use microscopic text.",
  "Constraints: no watermark, no extra text beyond spec, no logos/trademarks unless specified.",
].join("\n");

export const IMAGE_TEXT_READABILITY_OVERRIDE = [
  "[READABILITY OVERRIDE — supersedes any earlier small-font/density instruction]",
  "Card body text must look like 22-26pt on a 16:9 slide, readable in a web preview.",
  "Never render a card as a huge empty box with one tiny sentence at the top.",
  "Each card body should occupy the central reading area with 2-3 wrapped Korean lines and strong contrast.",
  "If there is too much text, use fewer/larger cards and concise line wrapping; do not shrink below readable size.",
].join("\n");

/** 이미지 모델에 항상 덧붙이는 품질 푸터 */
export const IMAGE_RENDER_QUALITY_FOOTER = [
  "[RENDER QUALITY: production-grade clean + readable]",
  OPENAI_SLIDE_ARTIFACT_RULES,
  "Readability: title + intro + ALL bullets/cards must be placed with card body 22-26pt feel. Keep details concise rather than tiny.",
  "Forbid: 1~3-word title-only slides, giant headline blocks, unused whitespace over half the canvas, missing cards, or tiny one-line card text.",
  "Canvas: render full 16:9 with 7% safe margins. No crop, no overlap, no duplicate sentences, no truncated lines.",
  "Typography: Pretendard/Noto Sans style stack, good contrast, Korean legibility first, balanced hierarchy from title to card body.",
  "Color: use vivid accent palette. Cards, headers, icons, and chart marks should use blue/green/gold/teal/coral accents.",
  "Avoid: clip art, stock people handshakes, random photo dumps, noisy decorations, monochrome-only themes.",
  "Fallback rule for short decks: every slide must still contain at least 3 information zones (header + body + one supporting row/notes).",
  IMAGE_TEXT_READABILITY_OVERRIDE,
].join("\n");

const THEME_DESIGN_HINTS: Record<ThemeId, string> = {
  "modern-dark":
    "Hint: use dark canvas (#0F172A) for emphasis/closing slides; prefer light cards for dense feature lists.",
  "clean-white":
    "Hint: light informational slides (#FAFAF9 / #FFFFFF) for announcements and feature grids; blue #2563EB + green #16A34A accents work well.",
  "gradient-blue":
    "Hint: product-launch energy on title/hero slides; switch to clean white for feature-detail slides.",
  "nature-green":
    "Hint: organic greens for sustainability/HR/wellness content; white cards for readability.",
  "corporate-navy":
    "Hint: navy (#0B1F3A) for executive takeaways only — do NOT force navy on every slide; use white for tool guides and notices.",
  "creative-coral":
    "Hint: warm accents for creative pitches; calm white base when content is instructional.",
};

const VISUAL_STYLE_DESIGN_HINTS: Record<VisualStyle, string> = {
  professional:
    "Tone: polished corporate — layout still content-driven (flyer, grid, steps, chart as needed). Flat icons, clean spacing.",
  creative:
    "Tone: editorial illustration where story slides need it; revert to clean grids for factual feature lists.",
  "bold-playful":
    "Tone: energetic workshop — rounded cards and friendly icons for training; structured grids for specs.",
  minimal:
    "Tone: typography-led, maximum whitespace — but still pick layout by content (grid vs steps vs split).",
};

/** 슬라이드 타입 + 콘텐츠 힌트로 레이아웃 후보 반환 */
export function getSlideLayoutPattern(
  type: SlideType,
  slideNumber: number,
  hints?: { bulletCount?: number; title?: string },
): string {
  const bulletCount = hints?.bulletCount ?? 0;

  const isFeatureHeavy = bulletCount >= 3 && bulletCount <= 8;

  if (type === "content" && isFeatureHeavy) {
    return [
      "LAYOUT PATTERN: Numbered card grid — equal-sized cards, icons, generous padding, clean alignment.",
      "LAYOUT PATTERN: Two-column structured cards — readable grouping, consistent gutters.",
    ][slideNumber % 2];
  }

  const patterns: Record<SlideType, string[]> = {
    title: [
      "LAYOUT PATTERN: Cover — content-driven hero (product launch / report / training — match topic), headline + subtitle, optional badge.",
      "LAYOUT PATTERN: Cover — bold typographic opener, minimal text, accent motif matching subject matter.",
    ],
    section: [
      "LAYOUT PATTERN: Section divider — oversized chapter number + title, single line, accent band.",
    ],
    content: [
      "LAYOUT PATTERN: Feature grid — 2×2, 1×3, or 2×3 numbered cards; each card: icon + title + 2-3 large body lines; render ALL bullet text readably.",
      "LAYOUT PATTERN: Two-column structured text — frosted cards, thin icons, generous padding.",
      "LAYOUT PATTERN: Icon row grid — 2×3 cells, one bullet per cell with matching flat icon.",
    ],
    image_content: [
      "LAYOUT PATTERN: Story split 50/50 — text column left, contextual illustration right.",
    ],
    chart: [
      "LAYOUT PATTERN: Data insight — headline conclusion top, custom infographic center, footnote bottom.",
    ],
    kpi: [
      "LAYOUT PATTERN: KPI dashboard — 3 large stat cards in a row, number dominant.",
    ],
    comparison: [
      "LAYOUT PATTERN: Compare — 50/50 two bordered cards, Before left / After right.",
    ],
    summary: [
      "LAYOUT PATTERN: Closing — numbered takeaway cards in strip or 2×3 grid.",
    ],
  };

  const options = patterns[type] ?? patterns.content;
  return options[(slideNumber - 1) % options.length] ?? options[0];
}

export function buildThemeDesignHint(theme: ThemeId, visualStyle: VisualStyle, stylePrompt?: string) {
  return [
    "THEME HINT (content may override — pick layout/palette per slide):",
    THEME_DESIGN_HINTS[theme] ?? THEME_DESIGN_HINTS["clean-white"],
    VISUAL_STYLE_DESIGN_HINTS[visualStyle],
    stylePrompt?.trim() ? `User custom direction: ${stylePrompt.trim()}` : "",
    "Remember: theme is a hint. Every slide must meet the cleanliness floor — organized, readable, properly spaced.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function appendImageQualityFooter(prompt: string) {
  const trimmed = prompt.trim();

  if (trimmed.includes("[READABILITY OVERRIDE")) {
    return trimmed;
  }

  if (trimmed.includes("[RENDER QUALITY")) {
    return `${trimmed}\n\n${IMAGE_TEXT_READABILITY_OVERRIDE}`;
  }

  return `${trimmed}\n\n${IMAGE_RENDER_QUALITY_FOOTER}`;
}
