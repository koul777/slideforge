# Checkpoint — 2h plan 2026-07-07

## 완료 (A–F)

| 블록 | 상태 | 산출물 |
|------|------|--------|
| A | ✅ | `/api/parse-brand-pptx`, `pptx-brand-parser.ts`, Step3 PPTX 업로드 |
| B | ✅ | `web-extract.ts`, `extract-source` YouTube+웹 |
| C | ✅ | `font-embed.ts`, ExportModal `embedFonts` 토글 |
| D | ✅ | `brand-library-store.ts`, Step3 라이브러리 저장/삭제 |
| E | ✅ | `duplicateSlide`, `batch-regenerate-images-client`, Step4 UI |
| F | ✅ | `e2e-openai.mjs`, smoke 5/5, build 9 API |

## 검증

- `npm run typecheck` ✅
- `npm run build` ✅ (API 9개)
- `npm run smoke` ✅

## P2 잔여

- pptxgenjs zip 레벨 폰트 바이너리 임베딩
- OpenAI E2E (키 있을 때 `npm run e2e:openai`)
