# Gamma AI 벤치마크 (2026-07-06)

공개 웹·리뷰·Gamma 공식 가이드 기준. **UI/코드 복제 금지** — `docs/product-ethics.md` 참고.

참고: [Gamma 카드 시스템 가이드](https://gamma.app/explore/content/guides/how-gamma-maps-content-directly-to-slides-using-its-card-system), [제품 페이지](https://gamma.app/products/presentations), [Gamma 101](https://lab.gamma.app/gamma-101-module-1-lesson-3)

---

## Gamma가 잘하는 것 (벤치마크 대상)

| 영역 | Gamma 강점 | SlideForge 대응 방향 (오리지널) |
|------|------------|--------------------------------|
| **속도** | 프롬프트→완성 초안 45~90초 | 2단계 파이프라인 유지 + 병렬 이미지(3장) + 진행 메시지 |
| **스마트 레이아웃** | 타임라인·아이콘 그리드·비교·갤러리 등 **콘텐츠에 맞는 블록** 자동 선택 | `chart`/`kpi`/`comparison`/`image_content` 타입 확장 + 재생성 시 **레이아웃 힌트** 선택 UI |
| **Agent 대화 편집** | “톤 바꿔줘”, “이 카드만 짧게”, 덱 전체 리스타일 | 슬라이드별 **수정 지시** 입력 → `regenerate-slide` `instruction` (이미 API 있음) |
| **Try new layout** | 한 카드에 여러 레이아웃 미리보기 | P1: “이 슬라이드 레이아웃 변경” 시 타입 후보 제안 (복제 UI 아님) |
| **테마·브랜드** | 커스텀 색·폰트·로고 테마 에디터 | 기존 6테마 + P1 **브랜드 프리셋** JSON (Skill 골격) |
| **문서→덱** | Word/PDF/Google Doc 업로드 | 직접 텍스트 + P1 파일 붙여넣기/URL |
| **멀티 포맷** | 덱·문서·웹페이지·SNS | **범위 외** — SlideForge는 **PPTX 품질**에 집중 |
| **웹 공유·분석** | 링크 공유, 카드별 체류 분석 | P2 — 우선 export 품질 |
| **임베드** | YouTube, Figma, Loom 등 라이브 임베드 | P2 — PPT에서는 링크/썸네일 수준만 |

---

## Gamma 약점 (우리가 이기는 지점)

리뷰·비교 글 공통 지적 ([AIUnpacking](https://aiunpacking.com/review/gamma/), [Alai](https://getalai.com/blog/gamma-alternatives), [24slides](https://24slides.com/presentbetter/gamma-app-review)):

1. **PPTX export 품질** — 카드(웹) 구조가 16:9 슬라이드와 안 맞아 레이아웃 깨짐·이미지 플래튼
2. **데이터 시각화** — 복잡 차트·재무 모델은 약함 → **네이티브 chart/KPI**가 SlideForge 차별점
3. **픽셀 단위 디자인** — 블록 그리드에 갇힘 → pptxgenjs로 **편집 가능 객체** 유지
4. **라이브 발표** — 카드 스크롤 중심 → **Presenter 슬라이드** 포맷 강화

**포지션**: Gamma는 “링크로 빨리 보여주기”, SlideForge는 “**회사에서 쓰는 PPT 파일**로 끝까지”.

---

## Gamma Agent v3에서 배울 **개념** (구현은 자체)

- 웹 리서치 후 인용 (→ 우리: purpose + content + stylePrompt 강화)
- 덱 전체 리스타일 (→ theme/visualStyle 변경 후 선택 재생성)
- 섹션 재구성 (→ Guide Mode outline)
- 단일 카드 자연어 수정 (→ `instruction` UI)
- 다국어/톤 조정 (→ tone + stylePrompt)

---

## SlideForge P1 우선순위 (Gamma 반영)

1. [ ] Step 4 **슬라이드 수정 지시** 입력 (Agent 개념, UI는 자체)
2. [ ] **레이아웃 힌트** — 재생성 시 content/chart/kpi/image_content 선택
3. [ ] **템플릿 프리셋** — SlideForge 오리지널 4~6종 (이름·구조 자체 설계)
4. [ ] PDF export (Gamma도 지원 — 우리도 parity, 구현 방식은 자체)
5. [ ] 프로젝트 JSON 저장/불러오기

---

## 표절 방지 체크리스트 (PR 전)

- [ ] 경쟁사 스크린샷을 UI 레퍼런스로 쓰지 않았는가
- [ ] 마케팅 카피·튜토리얼 문장을 그대로 쓰지 않았는가
- [ ] 경쟁사 브랜드명을 제품명처럼 쓰지 않았는가
- [ ] 프롬프트는 우리 도메인(HR·한국어 발표)에 맞게 자체 작성했는가
