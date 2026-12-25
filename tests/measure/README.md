# 측정 다시 하기

README의 성능 표를 다시 재는 도구입니다. 문항은 모두 지어낸 자료이고, 모델은 부르지 않습니다. `fake-cli/`의 가짜 `codex`와 `claude`가 미리 써 둔 응답을 돌려줍니다.

Node.js 22.18 이상이 필요하고, macOS에서만 돌려 봤습니다.

```bash
npm install
npx playwright install chromium
npm run build
node tests/measure/measure.mjs --part export,gen,files,security --split dev --root . --port 4280
node tests/measure/measure.mjs --part ui --split dev --root . --port 4280
```

이전 판과 견주려면 이전 판을 다른 폴더에 꺼내 빌드하고 그 폴더를 `--root`에 적습니다.

```bash
git worktree add ../slideforge-before a8c606d
(cd ../slideforge-before && npm install && npm run build)
node tests/measure/measure.mjs --part export,files --split dev --root ../slideforge-before --port 4280
node tests/measure/compare-speed.mjs --base ../slideforge-before --work . --port 4284 --rounds 7
```

`compare-speed.mjs`는 잰 값을 `.tmp/speed.jsonl`에 쌓고 쌓인 전체의 가운데 값을 냅니다. 컴퓨터가 바쁘면 값이 크게 흔들리므로 세 번쯤 돌려 20회를 넘깁니다. 처음부터 다시 재려면 그 파일을 지웁니다.

## 두 가지 문항

- `*.dev.mjs`: 고치면서 되풀이해 잰 문항입니다.
- `*.holdout.mjs`: 고치는 동안 보지 않다가 마지막에 한 번 잰 문항입니다. README 표의 "따로 둔 문항" 값입니다.

"따로 둔 문항"을 잰 뒤 도구의 잘못 두 가지를 찾아 고쳤습니다. README에는 고치기 전 도구로 잰 값을 그대로 두었으므로, 지금 도구로 재면 다르게 나올 수 있습니다.

- 배경의 장식 타원을 글 칸으로 보고, 걸친 글을 "넘침"으로 셌습니다. PPTX 15장 중 6장이 여기에 걸렸습니다.
- 모델이 요점을 배열이 아니라 글 하나로 준 문항에서 글자를 하나씩 세어, 원문 보존 비율의 분모가 65개 늘었습니다. README 표에는 이 비율을 싣지 않았습니다.

## 판정 방식

- PPTX는 PowerPoint로 열지 않습니다. 맑은 고딕과 Pretendard의 글자 폭으로 줄바꿈을 계산해 칸을 넘는지 봅니다.
- PDF는 글자 위치를 읽고, 화면은 헤드리스 Chromium에서 봅니다.

## 다른 도구

- `check.sh`: 타입, 린트, 단위 시험, 빌드를 한 번에 돌립니다.
- `e2e.mjs`: 빌드한 앱에 `e2e/` 시험을 돌립니다.
- `readme.mjs`: README에 적은 기능을 하나씩 눌러 보고 `docs/images/`의 그림을 다시 찍습니다.
