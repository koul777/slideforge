# PRD — SlideForge Premium

- 작성일: 2026-07-06
- 프로젝트: `C:\workspace\ppt` (HRKIM PPT 생성기 / SlideForge)
- 목표: **사람들이 돈 주고 쓸 수 있는** AI 프레젠테이션 생성기
- 작업 방식: 밤샘 무인 세션 (Run Everything)

---

## 1. 제품 비전

**그림 + 편집 가능한 PPT**를 한 번에 만드는 상용급 AI 프레젠테이션 생성기.

| 영역 | SlideForge 구현 |
|------|----------------|
| 비주얼 | 슬라이드별 `imagePrompt` → AI 이미지 자동 생성·삽입 |
| 구조·데이터 | 액션 타이틀, 네이티브 차트·KPI, pptxgenjs `addChart`/`addTable`/`addImage` |

**한 줄 정의:** 텍스트만 뽑는 도구가 아니라, **그림 + 편집 가능한 PPT**를 한 번에 만드는 상용급 생성기.

---

## 2. 현재 상태 (As-Is)

| 영역 | 상태 |
|------|------|
| 위저드 | 4단계 완성 (주제→콘텐츠→디자인→편집/다운로드) |
| AI 텍스트 | gpt-4.1 + strict JSON, 정규화/과밀분할 방어 |
| Export | pptxgenjs, 6테마, 5레이아웃, 16:9/4:3 |
| **이미지** | ❌ 없음 |
| **차트/KPI** | ❌ 없음 |
| **액션 타이틀** | ❌ 프롬프트 미적용 |
| **부분 재생성** | ❌ 전체 재생성만 |
| **상태 저장** | ❌ 새로고침 시 초기화 |

---

## 3. 목표 상태 (To-Be) — 밤샘 MVP

### P0 (이번 밤샘 필수)

- [x] **액션 타이틀** — 모든 슬라이드 제목이 결론형 문장 (`generate-slides/route.ts` SYSTEM_PROMPT)
- [x] **AI 이미지 파이프라인** — 표지·핵심 슬라이드에 자동 생성 이미지 (`generate-images/route.ts`)
- [x] **네이티브 차트** — `chart` 슬라이드 타입, PPT에서 편집 가능 (`layouts.ts` drawChartSlide + pptxgenjs addChart)
- [x] **KPI 대시보드** — `kpi` 슬라이드 타입, 목표 수치 카드 (`layouts.ts` drawKpiSlide)
- [x] **이미지+텍스트 분할** — `image_content` 레이아웃 (`layouts.ts` drawImageContentSlide + `SlidePreview.tsx`)
- [x] **최상위 모델** — `OPENAI_TEXT_MODEL` / `OPENAI_IMAGE_MODEL` 환경변수 (`src/lib/openai-models.ts`)
- [x] **comparison 인코딩 버그** 수정 (`layouts.ts` getComparisonHeadings → Before/After)
- [x] **미리보기-Export 일치** — 웹 미리보기에 이미지/차트/KPI 반영 (`SlidePreview.tsx`)

### P1 (다음 스프린트)

- [x] 슬라이드 단위 재생성 ("이 장만 다시") — `/api/regenerate-slide`, Step 4 버튼
- [x] Guide Mode — 아웃라인 확정 후 순차 생성 (`/api/generate-outline`, Step 1·4)
- [x] 덱 포맷·비주얼 스타일 — Presenter/Detailed, 4종 visualStyle, stylePrompt (Step 1·2)
- [x] 프로젝트 저장/불러오기 — `.slideforge.json` (Step 4, 이미지 선택 포함)
- [x] PDF export — `/api/export-pdf`, 보내기 모달에서 PPTX/PDF 선택
- [x] zustand persist — 이미지 persist 개선 (IndexedDB `slide-image-store.ts`)
- [x] 브랜드 Skill — JSON + **PPTX 파싱** (`/api/parse-brand-pptx`), 팀 라이브러리 IndexedDB
- [x] 폰트 임베딩 — zip 레벨 OOXML obfuscated font (`font-zip-embed.ts`) + export 옵션

### P2 (상용화)

- [ ] 인증/과금
- [ ] Cloud Agent / API
- [~] 팀 브랜드 템플릿 라이브러리 — 클라이언트 IndexedDB + **서버 API** (`/api/brand-library`)

---

## 4. 사용자 플로우 (개선 후)

```
1. 주제·목적·장수 입력
2. AI가 15장 구조 + 액션 타이틀 + imagePrompt/chart/kpi 스펙 생성
3. (자동) 슬라이드별 AI 이미지 생성 (진행률 표시)
4. 미리보기에서 편집·재정렬
5. PPTX 다운로드 — 이미지·차트·KPI 모두 네이티브/편집 가능
```

---

## 5. 슬라이드 타입 확장

| type | 용도 | 비주얼 |
|------|------|--------|
| `title` | 표지 | 히어로 AI 이미지 (배경) |
| `section` | 섹션 구분 | 네이티브 장식 |
| `content` | 텍스트 중심 | bullet 패널 |
| `image_content` | 스토리+그림 | 좌 텍스트 / 우 AI 이미지 |
| `chart` | 데이터 인사이트 | 네이티브 막대/도넛 차트 |
| `kpi` | 전략 목표 | KPI 카드 그리드 |
| `comparison` | Before/After | 2단 비교 (표 개선) |
| `summary` | 마무리 | CTA 텍스트 |

---

## 6. AI 파이프라인

### 6.1 텍스트 생성 (`/api/generate-slides`)

- 모델: `OPENAI_TEXT_MODEL` (기본 `gpt-4.1`)
- 프롬프트 규칙 추가:
  - 제목 = 액션 타이틀 (결론형)
  - 슬라이드당 1 메시지, bullet 2~4개
  - 표지/핵심 3~4장에 `imagePrompt` (영문, 아트 디렉션 통일)
  - 수치 슬라이드는 `chart` 또는 `kpi` 타입
  - 허위 통계 생성 금지

### 6.2 이미지 생성 (`/api/generate-images`)

- 모델: `OPENAI_IMAGE_MODEL` (기본 `gpt-image-1`)
- 입력: 슬라이드 배열 중 `imagePrompt` 있는 항목
- 출력: base64 → `imageData` 필드에 저장
- 공통 아트 디렉션 프롬프트 접두어:
  > "Premium corporate presentation illustration, modern clean tech style, soft gradients, navy blue palette, no text, no logos:"

### 6.3 Export (`/api/export-pptx`)

- `imageData` → `slide.addImage()`
- `chart` → `slide.addChart()`
- `kpi` → 네이티브 도형 카드

---

## 7. 디자인 시스템 (통합)

- 웹(`globals.css`) ↔ PPT(`themes.ts`) 색상 단일 소스화 (P1)
- 16:9 기본, 여백 0.5in+, 제목 28~44pt
- 6테마 유지, `corporate-navy`를 프리미엄 기본값 권장

---

## 8. 밤샘 작업 계획

| Phase | 작업 | 산출물 |
|-------|------|--------|
| 0 | PRD 확정 | `docs/PRD.md` |
| 1 | 타입·스키마·프롬프트 업그레이드 | `types/`, `generate-slides/route.ts` |
| 2 | 이미지 생성 API | `generate-images/route.ts` |
| 3 | PPT 레이아웃 (이미지/차트/KPI) | `layouts.ts` |
| 4 | 웹 미리보기 반영 | `SlidePreview.tsx` |
| 5 | 생성 플로우 연결 + 진행 UI | `page.tsx` |
| 6 | E2E 테스트 (생성→이미지→다운로드) | `reports/verification.md` |
| 7 | 버그 수정 루프 | 최종 빌드 |

---

## 9. 성공 기준

- [ ] HR 주제로 10장 생성 시 **3장 이상 AI 이미지** 포함
- [ ] **1장 이상 네이티브 차트** 포함
- [ ] **1장 이상 KPI 카드** 포함
- [ ] PowerPoint에서 열어 **이미지·차트 편집 가능**
- [ ] 제목이 전부 **액션 타이틀** (주제 라벨 아님)
- [ ] `npm run typecheck` 통과
- [ ] 실제 PPTX 다운로드 성공

---

## 10. 환경 변수

```env
OPENAI_API_KEY=sk-...
OPENAI_TEXT_MODEL=gpt-4.1
OPENAI_IMAGE_MODEL=gpt-image-1
ENABLE_IMAGE_GENERATION=true
```

---

## 11. 범위 제외 (이번 밤샘)

- 결제/인증
- PDF/Google Slides export
- 멀티유저
- 웹사이트 전체 리디자인 (기능 우선)
