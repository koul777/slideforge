# 맥에서 측정할 때 쓰는 환경. 브라우저 위치와 배정된 포트만 담는다.
export CHROMIUM_PATH="${CHROMIUM_PATH:-$(ls -d ~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell 2>/dev/null | tail -1)}"
export NEXT_TELEMETRY_DISABLED=1
