// 빌드한 앱에 e2e를 돌린다(개발 서버를 띄우지 않아 .next를 건드리지 않는다). node tests/measure/e2e.mjs [포트] [playwright 인자...]
import { spawnSync } from "node:child_process";
import path from "node:path";

import { startApp } from "./lib/server.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const [port = "4286", ...rest] = process.argv.slice(2);
const app = await startApp({ root, port: Number(port) });
try {
  const result = spawnSync(process.execPath, [path.join(root, "node_modules/@playwright/test/cli.js"), "test", ...rest], {
    cwd: root, stdio: "inherit", timeout: 110_000, env: { ...process.env, PLAYWRIGHT_PORT: port, PLAYWRIGHT_CHROMIUM_PATH: process.env.CHROMIUM_PATH },
  });
  process.exitCode = result.status ?? 1;
} finally {
  await app.stop();
}
