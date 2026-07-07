# Checkpoint 4 — 연속 작업 (2026-07-07)

## 추가 구현

| 항목 | 산출물 |
|------|--------|
| Full E2E 스크립트 | `scripts/e2e-full.mjs` (slides→images→pptx→pdf) |
| env 로더 | `scripts/lib/load-env.mjs` |
| PPTX zip 폰트 임베딩 | `src/lib/pptx/font-zip-embed.ts` |
| 테마 단일 소스 | `src/lib/theme-tokens.ts` → `pptx/themes.ts` |
| 팀 브랜드 서버 API | `/api/brand-library`, `data/team-brands.json` |
| Playwright UI E2E | `playwright.config.ts`, `e2e/wizard.spec.ts` |
| Step4 UX | 슬라이드 추가, Ctrl+D/N, 화살표 탐색 |

## 검증

- `npm run typecheck` ✅
- `npm run build` ✅ (API **10개**)
- `npm run smoke` — brand-library 포함
- `npm run e2e:full` — **OpenAI API key invalid (401)** — 스크립트·서버 경로는 정상
- `npm run e2e:ui` — Playwright

## 사용자 조치 필요

`.env.local`의 `OPENAI_API_KEY`를 유효한 키로 교체 후:

```bash
npm run build && npm run start
npm run e2e:full
```

폰트 바이너리 임베딩: `public/fonts/NotoSansKR-Regular.otf` 등 배치 시 zip 임베딩 활성화
