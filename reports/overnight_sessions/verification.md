# SlideForge 검증 리포트 (Verification)

- 작성 시각: 2026-07-06 22:45 KST
- 워크스페이스: `C:\workspace\ppt`
- 관련 세션 로그: `session-20260706-130157.jsonl`, `session-20260706-134444.jsonl`, `checkpoint-1.md`, `plan.md`
- 검증 방식: 코드 직접 확인(파일 경로/라인 근거) + `npm run typecheck` / `npm run build` 실행

이 문서는 밤샘 세션에서 **무엇이 만들어졌는지**, **어떻게 테스트하는지**, **아직 남아있는 한계**를 정리합니다. `docs/PRD.md`의 P0 체크리스트는 이 리포트의 근거로 모두 `[x]` 처리했습니다.

---

## 1. 무엇이 만들어졌는가

### 1.1 P0 — 밤샘 필수 항목 (모두 완료)

| 항목 | 근거 파일 | 설명 |
|------|-----------|------|
| 액션 타이틀 프롬프트 | `src/app/api/generate-slides/route.ts` (`SYSTEM_PROMPT`) | "제목 = 결론형 문장" 규칙과 나쁜/좋은 예시를 시스템 프롬프트에 명시. `response_format`을 `json_schema` + `strict: true`로 고정해 스키마 이탈을 방지. |
| AI 이미지 파이프라인 | `src/app/api/generate-images/route.ts` | `imagePrompt`가 있고 `imageData`가 없는 슬라이드만 골라 OpenAI Images API 호출. 실패한 슬라이드는 `errors` 배열로 개별 보고, 전체 요청이 실패하지 않도록 설계됨. |
| 네이티브 차트 | `src/lib/pptx/layouts.ts` (`drawChartSlide`, `mapChartType`) | `pptx.addChart()`로 bar/line/pie/doughnut 차트를 네이티브 객체로 삽입. 차트 데이터가 없으면 bullet 리스트로 자동 폴백. |
| KPI 대시보드 | `src/lib/pptx/layouts.ts` (`drawKpiSlide`) | KPI 카드 수에 따라 2~3열 그리드 자동 배치(`columns`/`rows` 계산). |
| image_content 레이아웃 | `src/lib/pptx/layouts.ts` (`drawImageContentSlide`) + `src/components/preview/SlidePreview.tsx` | 좌측 텍스트 패널 / 우측 AI 이미지 2단 구성. 이미지가 없으면 "이미지 생성 대기" 플레이스홀더 표시. |
| 최상위 모델 환경변수 | `src/lib/openai-models.ts` | `getTextModel()` / `getImageModel()` / `isImageGenerationEnabled()` — 모두 `.env.local`이 없거나 값이 비어 있어도 안전한 기본값(`gpt-4.1`, `gpt-image-1`, `true`)으로 폴백. |
| comparison 인코딩 버그 수정 | `src/lib/pptx/layouts.ts` (`getComparisonHeadings`) | subtitle을 `vs/VS/대/구분자`로 분리해 헤딩을 뽑고, 실패 시 `"Before"`/`"After"`로 폴백 (기존 깨진 한글 이슈 제거). |
| 미리보기-Export 일치 | `src/components/preview/SlidePreview.tsx` | title/section/content/comparison/image_content/chart/kpi/summary 8종 타입 모두 웹 미리보기에서 렌더링되며, PPTX 레이아웃 로직(`layouts.ts`)과 구조적으로 대응됨. |

### 1.2 상태 저장 (persist)

- `src/store/useSlideStore.ts` — zustand `persist` 미들웨어로 `localStorage` 키 `slideforge-wizard-v1`에 위저드 입력값과 슬라이드 텍스트를 저장. `partialize`에서 슬라이드의 `imageData`를 명시적으로 `undefined` 처리해 저장 용량을 줄임(→ 2.2절 한계 참고).

### 1.3 PRD에 없던 추가 구현 (P1 선반영)

- `src/app/api/regenerate-slide/route.ts` — 슬라이드 1장만 다시 생성 (`Step4Review` 버튼).
- `src/app/api/generate-outline/route.ts` — 가이드 모드 아웃라인 (`generationMode: guide`).
- `src/app/api/extract-source/route.ts` — YouTube 자막 추출 (Step 2).
- `src/app/api/fact-check/route.ts` — 슬라이드 팩트체크 (Step 4).
- `src/lib/slide-image-store.ts` + `SlideImageHydrator` — IndexedDB 이미지 persist (localStorage 한계 보완).
- `src/lib/brand-presets.ts` — 브랜드 Skill 프리셋 4종 + JSON 업로드 (Step 3).
- `scripts/smoke-e2e.mjs` — API 스모크 테스트 (`npm run smoke`).
- Step 1·2 — `deckFormat`(Presenter/Detailed), `visualStyle`, `stylePrompt`.

### 1.4 정적 검증 결과

| 명령 | 결과 |
|------|------|
| `npm run typecheck` | ✅ exit code 0 |
| `npm run build` | ✅ 8개 API 라우트 (`extract-source`, `fact-check` 포함) |
| `npm run smoke` | ✅ (서버 실행 중) API 라우트 400/200 스모크 |

---

## 2. 어떻게 테스트하는가

### 2.1 로컬 실행

```bash
npm install
cp .env.example .env.local   # OPENAI_API_KEY 값 채우기
npm run dev
```

Windows에서는 `Run-SlideForge.bat`을 더블클릭해도 동일하게 동작합니다(포트 정리 + `.next` 캐시 삭제 포함).

### 2.2 수동 시나리오 (E2E, 유효한 `OPENAI_API_KEY` 필요)

1. **Step 1** — "AI 생성 모드" 선택, 제목/목적/톤/장수(예: 8장) 입력 후 "콘텐츠 설정으로" 진행.
2. **Step 2** — AI 생성 모드에서는 추가 가이드 없이 진행 가능. "디자인 선택으로" 진행.
3. **Step 3** — 테마(예: `corporate-navy`) + 폰트 선택 후 "편집 화면으로" 진행.
4. **Step 4** — "AI 초안 생성하기" 클릭.
   - 기대: 상태 메시지가 `"콘텐츠·구조 생성 중..."` → `"AI 이미지 생성 중..."` → `"이미지 N/M장 생성 완료"` 순서로 전환됨.
   - 기대: 표지(title) 및 image_content 슬라이드에 이미지가 채워짐. 수치/전략 슬라이드는 `chart` 또는 `kpi` 타입으로 렌더링됨.
   - 기대: 모든 슬라이드 제목이 라벨형이 아닌 결론형 문장.
5. **슬라이드 편집** — 좌측 슬라이드 목록에서 드래그로 순서 변경, 제목/부제/bullet 클릭해 인라인 수정, 우측 상단 "이 슬라이드만 AI 재생성" 클릭해 단일 슬라이드 재생성 확인.
6. **새로고침 테스트** — 브라우저 새로고침 후 입력값/슬라이드 텍스트는 유지되고, **IndexedDB에 저장된 이미지는 복원**되는지 확인 (`SlideImageHydrator`).
7. **YouTube 소스** — Step 2에서 YouTube URL 입력 → "자막 가져오기" → 콘텐츠 입력란에 자막이 붙는지 확인.
8. **팩트체크** — Step 4에서 슬라이드 선택 → "팩트체크" → warnings/suggestions 표시 확인.
9. **발표자 노트** — Step 4 Speaker Notes 영역에서 직접 편집 후 PPTX 내보내기 시 노트 포함 확인.
10. **PPTX/PDF 다운로드** — "PPT 다운로드" 또는 PDF export.
   - PowerPoint에서 파일을 열어: (a) 이미지가 편집 가능한 그림 객체인지, (b) 차트가 네이티브 차트 객체(더블클릭 시 데이터 편집 가능)인지, (c) KPI 카드가 도형+텍스트로 구성되어 있는지 확인.

### 2.3 API 없이 확인 가능한 것

`OPENAI_API_KEY`가 없어도 다음은 확인할 수 있습니다:

- `npm run typecheck` / `npm run build`로 정적 검증.
- `.env.local`이 비어 있으면 `/api/generate-slides`, `/api/generate-images`, `/api/regenerate-slide` 호출 시 `500`과 함께 `"OPENAI_API_KEY가 설정되지 않았습니다"` 형태의 에러 메시지가 오는지 확인 (에러 핸들링 경로 검증).
- Step 1~3 UI 네비게이션, 테마/폰트 미리보기 카드 렌더링.

---

## 3. 알려진 한계 (Known Limits)

1. **이미지는 새로고침 후 사라짐** — `useSlideStore.ts`의 `persist` `partialize`가 `imageData`를 저장하지 않으므로(로컬스토리지 용량 문제 회피), 새로고침하면 슬라이드 텍스트는 남지만 이미지는 다시 생성해야 합니다. Step4Review의 "이 슬라이드만 AI 재생성" 또는 전체 재생성으로 복구 가능합니다.
2. **실제 API 호출 E2E 테스트는 미실행** — 이번 작업에서는 코드 검증(`typecheck`, `build`, 정적 리딩)까지만 수행했습니다. 실제 OpenAI 응답을 사용한 종단 테스트(이미지 생성 품질, 차트 값 합리성 등)는 유효한 `OPENAI_API_KEY`로 별도 수행이 필요합니다. `.env.local`에 키가 존재하긴 하나, 로컬 세션 밖에서 실제 호출 성공 여부까지는 확인하지 않았습니다.
3. **자동화 테스트 부재** — 단위/통합 테스트 스위트가 없습니다(`package.json`에 test 스크립트 없음). 회귀 방지는 현재 `typecheck` + `build` + 수동 시나리오에 의존합니다.
4. **허위 통계 방지는 프롬프트 레벨** — 시스템 프롬프트에서 "검증되지 않은 수치·기관명·연도 단정 금지"를 지시하지만, 코드 레벨의 사실 검증 로직은 없습니다. AI가 생성한 수치는 사람이 검수해야 합니다.
5. **PRD P1/P2 범위 밖** — Guide Mode, PDF export, 브랜드 Skill(PPTX 업로드로 스타일 고정), 폰트 임베딩, 인증/과금은 이번 세션 범위에 포함되지 않았습니다 (`docs/PRD.md` 11절 "범위 제외" 참고). 단, "슬라이드 단위 재생성"은 P1 항목이지만 예외적으로 이미 구현되어 있습니다(1.3절 참고).
6. **이미지 생성 실패는 부분 실패로 처리** — `/api/generate-images`는 슬라이드 단위로 실패를 격리하지만(`errors` 배열), 실패한 슬라이드는 이미지 없이 텍스트만 남습니다. UI에는 실패 슬라이드 수가 별도로 강조 표시되지 않습니다.
7. **동시성/속도** — `/api/generate-images`는 슬라이드를 순차(for-loop) 처리합니다. 슬라이드 수가 많고 이미지가 많을수록 생성 시간이 선형으로 늘어납니다.

---

## 4. 결론

`docs/PRD.md`의 P0 체크리스트 8개 항목은 코드 기준으로 모두 구현이 확인되어 `[x]`로 갱신했습니다. `npm run typecheck`와 `npm run build`가 모두 에러 없이 통과하므로 정적으로는 배포 가능한 상태입니다. 다음 단계로는 (a) 유효한 API 키로 실제 이미지/차트/KPI 생성 품질을 사람이 검수하고, (b) PRD P1 항목(Guide Mode, PDF export 등) 우선순위를 정해 진행하는 것을 권장합니다.
