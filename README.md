# SlideForge — AI Deck Studio

ChatGPT 이미지로 **완성형 슬라이드**를 만드는 AI 프레젠테이션 생성기입니다.  
주제·원문을 입력하면 GPT가 장별 텍스트와 이미지 프롬프트를 설계하고, OpenAI 이미지 모델이 슬라이드 이미지를 렌더합니다. 검토·수정 후 PPTX/PDF로보냅니다.

> Next.js 14 App Router · API Routes · Zustand persist · IndexedDB 이미지 캐시

---

## 목차

- [사용 설명서](#사용-설명서)
- [시스템 흐름](#시스템-흐름)
- [3단계 위저드](#3단계-위저드)
- [API 엔드포인트](#api-엔드포인트)
- [시작하기](#시작하기)
- [환경 변수](#환경-변수)
- [개발 명령어](#개발-명령어)
- [프로젝트 구조](#프로젝트-구조)
- [알려진 제한](#알려진-제한)

---

## 사용 설명서

### 전체 흐름 한눈에

```
[Step 1 기본 설정] → [Step 2 콘텐츠] → [Step 3 Studio]
        │                    │                  │
   주제·톤·장수        원문·비주얼 지시     프롬프트 생성 → 검토 → 이미지 생성 →보내기
```

| 단계 | 화면 | 하는 일 |
|------|------|---------|
| **1. 기본 설정** | 주제·입력 모드·톤·포맷·장수 | 덱의 뼈대를 정합니다 |
| **2. 콘텐츠** | 원문·키워드·비주얼 스타일·이미지 지시 | GPT/이미지 모델에 넘길 재료를 채웁니다 |
| **3. Studio** | 슬라이드 목록·프롬프트·미리보기·보내기 | 프롬프트 생성 → 수정 → 이미지 병렬 생성 → PPTX/PDF |

### Step 1 — 기본 설정

**AI 생성 모드**: 주제와 목적만으로 GPT가 콘텐츠를 기획합니다.

![Step 1 — AI 생성 모드](docs/screenshots/01-step1-ai-mode.png)

**직접 텍스트 입력**: 모드를 선택하면 바로 아래에 원문 입력란이 나타납니다. 주제 + 원문이 있어야 다음 단계로 진행됩니다.

![Step 1 — 직접 텍스트 입력](docs/screenshots/02-step1-direct-text.png)

| 옵션 | 설명 |
|------|------|
| **입력 모드** | AI 생성 / 직접 텍스트 |
| **톤** | 비즈니스 · 캐주얼 · 아카데믹 · 미니멀 |
| **포맷** | 발표자 슬라이드(비주얼 중심) / 상세 덱(문서형) |
| **생성 방식** | 빠른 생성 / 가이드 모드(아웃라인 승인 후 생성) |
| **장수** | 5~20장 (빠른 선택: 6·8·10·12·15) |

### Step 2 — 콘텐츠 · 이미지 지시

직접 입력 모드에서는 **원문 → 비주얼 스타일 → 이미지 지시 → URL 가져오기(선택)** 순입니다.

![Step 2 — 콘텐츠](docs/screenshots/03-step2-content.png)

| 영역 | 설명 |
|------|------|
| **원문 / 키워드** | 직접 입력: 필수 대형 입력란. AI 모드: 선택 키워드 |
| **비주얼 스타일** | 프로페셔널 / 크리에이티브 / 볼드·플레이풀 / 미니멀 |
| **이미지 생성 지시** | hex 색상, 폰트, medium, 무드 등 — 디자인 품질에 큰 영향 |
| **YouTube · 웹** | URL에서 본문 추출 후 입력란에 이어 붙임 (`/api/extract-source`) |

### Step 3 — Studio (생성 ·보내기)

처음 진입 시 **「슬라이드 프롬프트 생성」** 버튼으로 GPT가 `designSystem` + 장별 `imagePrompt` + 텍스트를 만듭니다.

![Step 3 — Studio 초기](docs/screenshots/04-step3-studio-empty.png)

프롬프트 생성 후 장별로 검토·수정하고 **「이미지 생성 (N장 병렬)」** 로 ChatGPT 이미지를 만듭니다.

![Step 3 — 프롬프트 검토](docs/screenshots/05-step3-studio-prompts.png)

| Studio 기능 | 설명 |
|-------------|------|
| 슬라이드 목록 | 드래그 정렬, 추가·복제·삭제 (키보드: ↑↓, Ctrl+D, Ctrl+N) |
| 프롬프트 패널 | 장별 `imagePrompt` 직접 편집 |
| 이미지 재생성 | 선택 슬라이드만 이미지 다시 생성 |
| 팩트체크 | 원문 대비 과장·수치 오류 가능성 검토 |
| 프로젝트 파일 | `.slideforge.json` 저장/불러오기 |
|보내기 | PPTX / PDF (16:9·4:3, 발표자 노트 옵션) |

#### 가이드 모드 (Step 1에서 선택)

1. Studio에서 **「아웃라인 생성」** → GPT가 N장 구조안 제시  
2. 검토 후 **「아웃라인 승인」** → 승인된 구조로 프롬프트 생성  
3. 이후 흐름은 빠른 생성과 동일

---

## 시스템 흐름

### 생성 파이프라인 (image-deck)

```mermaid
flowchart LR
  A[Step 1·2 입력] --> B["/api/generate-slides"]
  B --> C[designSystem + 장별 imagePrompt + title/bullets]
  C --> D[Studio 검토]
  D --> E["/api/generate-images"]
  E --> F[슬라이드별 PNG base64]
  F --> G[PPTX / PDF export]
```

1. **`/api/generate-slides`** — GPT가 덱 공통 `designSystem`(hex·타이포·그리드)과 장별 `imagePrompt`(DESIGN 블록 + 한국어 카피) 작성  
2. **`enrichSlidesForImageDeck`** — 테마·비주얼 스타일·품질 푸터를 프롬프트에 조합 (`slide-image-prompts.ts`, `slide-design-direction.ts`)  
3. **사용자 검토** — Studio에서 프롬프트 수정  
4. **`/api/generate-images`** — 최대 3장 병렬, `quality=high`, 1536×1024  
5. **IndexedDB** — 생성 이미지 `SlideImageHydrator`로 복원  
6. **`/api/export-pptx` · `/api/export-pdf`** —보내기

### 상태 저장

| 저장소 | 내용 |
|--------|------|
| `localStorage` (`slideforge-wizard-v3`) | 위저드 입력, 슬라이드 텍스트·프롬프트 (이미지 제외) |
| `IndexedDB` (`slide-image-store`) | 슬라이드별 `imageData` (새로고침 후 복원) |

### 슬라이드 타입 (8종)

`title` · `section` · `content` · `image_content` · `chart` · `kpi` · `comparison` · `summary`

- 제목은 **액션 타이틀**(결론형 문장) 강제  
- 장당 bullet 6~10개, subtitle·발표자 노트 포함 (프롬프트 단계에서 밀도 지시)

---

## 3단계 위저드

| # | 컴포넌트 | 파일 |
|---|----------|------|
| 1 | `Step1Topic` | `src/components/wizard/Step1Topic.tsx` |
| 2 | `Step2Content` | `src/components/wizard/Step2Content.tsx` |
| 3 | `Step4Review` (Studio) | `src/components/wizard/Step4Review.tsx` |

> 예전 4단계(디자인 선택·편집형 PPT)는 제거되었습니다. `Step3Design.tsx`는 레거시 파일이며 라우팅에 연결되지 않습니다.

---

## API 엔드포인트

| 메서드 | 경로 | 역할 |
|--------|------|------|
| POST | `/api/generate-slides` | 장별 텍스트 + imagePrompt + designSystem 생성 |
| POST | `/api/generate-outline` | 가이드 모드 아웃라인 |
| POST | `/api/generate-images` | 슬라이드 이미지 생성 |
| POST | `/api/regenerate-slide` | 슬라이드 1장 텍스트·프롬프트 재생성 |
| POST | `/api/extract-source` | YouTube·웹 본문 추출 |
| POST | `/api/fact-check` | 슬라이드 팩트체크 |
| POST | `/api/export-pptx` | PPTX 다운로드 |
| POST | `/api/export-pdf` | PDF 다운로드 |
| POST | `/api/parse-brand-pptx` | 브랜드 PPTX 파싱 |
| GET/POST | `/api/brand-library` | 브랜드 프리셋 라이브러리 |

---

## 시작하기

### 사전 요구 사항

- Node.js 18+
- OpenAI API Key (텍스트 + 이미지 quota)

### 설치 및 실행

```bash
npm install
copy .env.example .env    # OPENAI_API_KEY 입력
npm run dev
```

브라우저: [http://localhost:3000](http://localhost:3000)

### Windows 원클릭

`Run-SlideForge.bat` — `.env` 준비, 의존성 설치, 포트 정리, `npm run dev`, 브라우저 오픈

---

## 환경 변수

| 변수 | 필수 | 기본값 | 설명 |
|------|------|--------|------|
| `OPENAI_API_KEY` | ✅ | — | OpenAI API 키 |
| `OPENAI_TEXT_MODEL` | | `gpt-4.1` | 슬라이드·프롬프트 생성 |
| `OPENAI_IMAGE_MODEL` | | `gpt-image-1` | 슬라이드 이미지 |
| `OPENAI_IMAGE_SIZE` | | `1536x1024` | 16:9 이미지 덱 해상도 |
| `OPENAI_IMAGE_QUALITY` | | `high` | 밀집 텍스트 슬라이드 권장 |
| `ENABLE_IMAGE_GENERATION` | | `true` | `false`면 이미지 단계 스킵 |

> ChatGPT 구독 크레딧과 API Billing quota는 별도입니다. `429 insufficient_quota` 시 [OpenAI Billing](https://platform.openai.com/settings/organization/billing)을 확인하세요.

---

## 개발 명령어

| 명령 | 설명 |
|------|------|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 프로덕션 서버 |
| `npm run typecheck` | TypeScript 검사 |
| `npm run smoke` | API 스모크 테스트 (서버 실행 중) |
| `npm run screenshots` | `docs/screenshots/` UI 캡처 갱신 |

---

## 프로젝트 구조

```
src/
  app/
    page.tsx                    # 3단계 위저드 셸
    api/                        # OpenAI·export·extract API
  components/
    wizard/                     # Step1Topic, Step2Content, Step4Review(Studio)
    preview/                    # SlideList, SlidePreview, SlidePromptPanel
    export/                     # PPTX/PDF 다운로드
    project/                    # 프로젝트 파일, 이미지 hydrate
  lib/
    slide-design-direction.ts   # 디자인 시스템·품질 프롬프트
    slide-image-prompts.ts      # 이미지 프롬프트 조립
    slide-utils.ts              # AI 응답 정규화
    progressive-image-generation.ts  # 병렬 이미지 생성 클라이언트
    wizard-steps.ts             # 3단계 라벨·보정
  store/useSlideStore.ts        # Zustand + persist v3
docs/
  screenshots/                  # README용 UI 캡처
  PRD.md
scripts/
  capture-screenshots.mjs       # Playwright 스크린샷
```

---

## 알려진 제한

- **OpenAI quota** — API 키에 Billing 잔액이 없으면 생성 단계에서 429 발생  
- **이미지 생성 시간** — 장수 × 고해상도·고품질이라 수 분 소요 가능 (병렬 3장)  
- **인증·결제·멀티유저** — 미구현  
- **편집형 PPT** (`deckRenderMode: editable`) — 레거시, 현재 UI는 image-deck 전용  

자세한 검증 시나리오: [`reports/overnight_sessions/verification.md`](./reports/overnight_sessions/verification.md)

---

## 기술 스택

| 영역 | 기술 |
|------|------|
| 프레임워크 | Next.js 14, React 18, TypeScript |
| 스타일 | Tailwind CSS |
| 상태 | zustand (persist) + IndexedDB |
| DnD | @dnd-kit |
| PPTX | pptxgenjs |
| PDF | pdf-lib |
| AI | OpenAI Responses API (JSON schema) + Images API |
