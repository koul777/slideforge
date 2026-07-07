import type { SlideType, ThemeId, VisualStyle } from "@/types";

/**
 * Design direction synthesized from:
 * - OpenAI GPT Image Prompting Guide §4.10 (artifact spec, not illustration)
 * - Alai "Best ChatGPT Prompts for Presentations" (visual system lock, layout-per-slide, block defaults)
 * - Penchan AI presentation tips (avoid blue-purple AI gradient trap, explicit hex)
 * - Pingax master-prompt pattern (consistent style directives across deck)
 */

/** GPT 텍스트 단계 — designSystem / imagePrompt 작성용 (영문) */
export const DESIGN_SYSTEM_AUTHORING_GUIDE = `
### Design quality bar (mandatory — equal priority to content)
Write every imagePrompt like an **artifact spec** (OpenAI): name the exact deliverable, canvas (16:9 landscape), hierarchy zones, real Korean text to render, and visual language. Not a vague illustration brief.

Reference quality: Apple Keynote, Stripe Series A deck, YC pitch slide, Gamma Pro, Linear marketing — never default ChatGPT navy-blue template, never clipart.

**STEP 1 — Lock visual system in designSystem BEFORE any slide (Alai pattern):**
- Primary color: [hex] | Accent color: [hex] | Background: [hex] | Text: [hex]
- Heading font feel: [Inter / Pretendard / SF Pro — bold, tight tracking]
- Body font feel: [same family — regular, line-height 1.55]
- Image medium: [flat vector / soft watercolor / editorial photography / soft-isometric 3D] — ONE medium for entire deck
- Visual mood: [clean editorial / warm handcrafted / bold poster / executive briefing]
- Deck motif: repeating badge (chapter number pill, corner accent line, gradient orb) on every slide

Avoid the AI-default trap (Penchan): no generic blue-purple gradient on dark background unless user explicitly requests it. Prefer low-saturation professional palettes with explicit hex.

**designSystem must define (specific, not vague):**
1. **Palette** — exact hex for canvas, surface/card, primary text, accent (max 4). Example pairs: #0B1426 + #C9A227; #FAFAF9 + #3B82F6; #111827 + #60A5FA.
2. **Typography** — scale: headline ~40-56pt feel, subhead ~20-24pt, body ~14-18pt. Korean: Pretendard or Noto Sans style, even stroke weight.
3. **Layout grid** — 12-column, 5-7% safe margins. Dense text → two-column cards or stat blocks, never one overflowing column.
4. **Visual language** — thin-line icons (not icons inside colored circles), flat/soft-isometric vector, frosted panels, 1px borders, soft shadows. One hero visual per slide.
5. **Consistency rule** — same medium, mood, and motif on ALL slides including regenerations.

**Each imagePrompt MUST follow this structure (English):**

DESIGN:
- BACKGROUND: [specific treatment — e.g. clean white #FFFFFF, NOT generic gradient]
- TYPOGRAPHY: [font feel, sizes, colors, placement zones]
- LAYOUT: [named pattern — see layout variety below; grid zones with %]
- COMPONENTS: [cards, charts, icons — style]
- MEDIUM & LIGHTING: [flat vector / watercolor / studio photo + lighting mood]
- ACCENT USAGE: [sparingly — highlights, chart bars, badges only]
- AVOID: [see blocklist below]

Render this Korean text exactly:
- Put every Korean string in 「」or quotes. Headline, subtitle, all bullets verbatim.
- For difficult spellings, letter-by-letter is acceptable.
- Use semi-opaque text panels if background is busy.

**Layout variety (Alai — do NOT repeat title+bullets+image on every slide):**
- title: full-bleed hero, headline bottom-left or center-left
- section: large chapter number + title, minimal text, accent band
- content: split 55/45 text/visual OR two-column card grid OR icon + headline rows
- chart/kpi: stat block with 3 large numbers OR custom infographic (not Excel default)
- comparison: 50/50 before/after columns in separate cards
- summary: numbered takeaway cards or horizontal strip
- Rule: no identical layout pattern on more than 2 consecutive slides.

**Block ChatGPT corporate defaults (Alai blocklist):**
- No icons inside colored circles
- No glossy corporate stock photos, business handshakes, smiling-at-camera
- No "Mission / Vision / Values" template framing unless content requires it
- No clip art, 3D WordArt, neon, rainbow gradients, heavy drop shadows
- No decorative clutter, watermarks, lorem ipsum, garbled Korean characters
- No generic "three bullet + random image right" on every slide
`.trim();

/** OpenAI §4.10 — productivity / slide image constraints */
export const OPENAI_SLIDE_ARTIFACT_RULES = [
  "Deliverable: one finished 16:9 landscape presentation slide image with all text rendered inside.",
  "Include real text and data directly in the prompt — do not summarize text as 'add bullet points'.",
  "Readable typography, polished spacing, clear hierarchy (title / body / data / caption zones).",
  "quality=high required when slide contains small text, dense bullets, chart labels, or footnotes.",
  "Constraints: no watermark, no extra text beyond spec, no logos/trademarks unless specified.",
].join("\n");

/** 이미지 모델에 항상 덧붙이는 품질 푸터 */
export const IMAGE_RENDER_QUALITY_FOOTER = [
  "[RENDER QUALITY — OpenAI artifact spec]",
  OPENAI_SLIDE_ARTIFACT_RULES,
  "Aesthetic: Series A / YC pitch-deck quality — highly readable text, clear data hierarchy, polished spacing, professional visual language.",
  "Korean typography: sharp Pretendard/Noto Sans style, high contrast, perfectly legible.",
  "Avoid: clip art, stock photography, overdesigned gradients/shadows, decorative elements, generic templates.",
  "Preserve deck design system exactly — this slide must match sibling slides in palette, font, and motif.",
].join("\n");

const THEME_DESIGN_HINTS: Record<ThemeId, string> = {
  "modern-dark":
    "Dark canvas #0F172A, elevated panels #1E293B, text #F8FAFC, accent cyan #22D3EE. Cinematic low-key lighting, subtle glow on accent elements.",
  "clean-white":
    "Off-white canvas #FAFAF9, cards #FFFFFF with hairline #E7E5E4 borders, text #1C1917, accent slate blue #3B82F6. Editorial magazine whitespace — preferred over AI purple-gradient default.",
  "gradient-blue":
    "Soft sky #E0F2FE to indigo #1E3A8A gradient (controlled, not neon), white headline, electric blue #2563EB accents. Product-launch energy.",
  "nature-green":
    "Deep forest #14532D to sage #DCFCE7 gradient, cream #FFFBEB text panels, accent emerald #10B981. Organic rounded shapes.",
  "corporate-navy":
    "Navy #0B1F3A canvas, gold #D4AF37 accent rules, warm white #F5F5F4 text. Boardroom gravitas.",
  "creative-coral":
    "Warm coral #F97316 to peach #FED7AA gradient, charcoal #1C1917 text on light panels, accent violet #7C3AED sparingly.",
};

const VISUAL_STYLE_DESIGN_HINTS: Record<VisualStyle, string> = {
  professional:
    "Medium: flat vector + thin-line icons. Mood: McKinsey/BCG executive briefing. Lighting: clean studio, soft shadows.",
  creative:
    "Medium: editorial illustration or soft watercolor. Mood: Behance feature / magazine poster. Lighting: dramatic but controlled.",
  "bold-playful":
    "Medium: rounded flat illustration. Mood: modern workshop pitch. Lighting: bright, optimistic. Still polished — never childish clipart.",
  minimal:
    "Medium: typography-led, minimal shapes. Mood: Swiss / Dieter Rams. 70% whitespace, one accent hex only.",
};

/** 슬라이드 타입별 레이아웃 패턴 (Alai: layout-per-slide) */
export function getSlideLayoutPattern(type: SlideType, slideNumber: number): string {
  const patterns: Record<SlideType, string[]> = {
    title: [
      "LAYOUT PATTERN: Cover — full-bleed hero visual (60%), headline bottom-left on gradient scrim, subtitle below, logo/badge bottom-right.",
      "LAYOUT PATTERN: Cover — centered oversized headline on soft abstract background, minimal subtitle, accent line under title.",
    ],
    section: [
      "LAYOUT PATTERN: Section divider — oversized chapter number left, bold title right, single supporting line, accent color band top or left edge.",
    ],
    content: [
      "LAYOUT PATTERN: Content — headline top-left band, two-column bullet cards below (3+3), thin icons left of each bullet, subtle abstract visual in right margin.",
      "LAYOUT PATTERN: Content — split 55/45: structured text left in frosted panel, contextual illustration right.",
      "LAYOUT PATTERN: Content — icon + headline row grid (2x3), each cell one bullet with small line icon.",
    ],
    image_content: [
      "LAYOUT PATTERN: Story — 50/50 editorial split: text column with headline + card bullets left, art-directed illustration right.",
    ],
    chart: [
      "LAYOUT PATTERN: Data — headline insight top, custom bar/line infographic center (muted blues/grays), footnote bottom-left, NOT Excel-default chart.",
    ],
    kpi: [
      "LAYOUT PATTERN: KPI — three large stat cards in a row, number dominant, label below, optional sparkline, equal spacing.",
    ],
    comparison: [
      "LAYOUT PATTERN: Compare — 50/50 two cards, Before header left / After header right, bullets inside each card, subtle color coding.",
    ],
    summary: [
      "LAYOUT PATTERN: Closing — headline top, numbered takeaway cards in horizontal strip or 2x3 grid, accent motif echoes title slide.",
    ],
  };

  const options = patterns[type] ?? patterns.content;
  return options[(slideNumber - 1) % options.length] ?? options[0];
}

export function buildThemeDesignHint(theme: ThemeId, visualStyle: VisualStyle, stylePrompt?: string) {
  return [
    "VISUAL SYSTEM LOCK (apply to every slide):",
    THEME_DESIGN_HINTS[theme] ?? THEME_DESIGN_HINTS["corporate-navy"],
    VISUAL_STYLE_DESIGN_HINTS[visualStyle],
    stylePrompt?.trim() ? `User custom direction: ${stylePrompt.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function appendImageQualityFooter(prompt: string) {
  const trimmed = prompt.trim();

  if (trimmed.includes("[RENDER QUALITY")) {
    return trimmed;
  }

  return `${trimmed}\n\n${IMAGE_RENDER_QUALITY_FOOTER}`;
}
