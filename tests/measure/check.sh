#!/bin/bash
# 맥에서 한 번에: 타입, 린트, 단위 시험, 빌드. 쓰는 법: bash tests/measure/check.sh
cd "$(dirname "$0")/../.." || exit 1
. tests/measure/env.sh
mkdir -p .tmp
npx tsc --noEmit || exit 1
npm run -s lint 2>&1 | grep -v "^$" | tail -5
node --import ./tests/unit/hooks.mjs --test tests/unit/*.test.mjs 2>&1 | grep -E "^(✖|ℹ (tests|pass|fail))"
npm run -s build > .tmp/build.log 2>&1 && echo "빌드 통과" || { tail -30 .tmp/build.log; exit 1; }
