import { spawnSync } from "node:child_process";

const checks = [
  "lint",
  "smoke:encoding",
  "typecheck",
  "build",
  "smoke:extract-file",
  "smoke:export-pptx",
  "smoke:export-pdf",
  "smoke:preview",
  "e2e:ui",
];

function getCommand(check) {
  if (process.platform === "win32") {
    return {
      command: "cmd.exe",
      args: ["/d", "/s", "/c", `npm.cmd run ${check}`],
    };
  }

  return {
    command: "npm",
    args: ["run", check],
  };
}

const startedAt = Date.now();
const playwrightPort = String(4300 + Math.floor(Math.random() * 1000));

for (const check of checks) {
  const checkStartedAt = Date.now();
  console.log(`\n=== ${check} ===`);

  const { command, args } = getCommand(check);
  const checkEnv =
    check === "e2e:ui"
      ? {
          PLAYWRIGHT_PORT: playwrightPort,
          PLAYWRIGHT_REUSE_SERVER: "0",
        }
      : {};
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", ...checkEnv },
    stdio: "inherit",
    windowsHide: true,
  });

  const seconds = ((Date.now() - checkStartedAt) / 1000).toFixed(1);

  if (result.status !== 0) {
    if (result.error) {
      console.error(result.error);
    }

    console.error(`\nFAILED ${check} after ${seconds}s`);
    process.exit(result.status ?? 1);
  }

  console.log(`PASSED ${check} in ${seconds}s`);
}

const totalSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);
console.log(`\nAll checks passed in ${totalSeconds}s.`);
