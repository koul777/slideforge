import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** 빌드한 앱을 127.0.0.1에 띄운다. 모델 CLI는 가짜로 바꾸고, 진짜 CLI가 있는 폴더는 PATH에서 뺀다. */
export async function startApp({ root, port }) {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), "slideforge-measure-"));
  const fake = path.join(here, "..", "fake-cli");
  for (const name of ["codex", "claude"]) fs.chmodSync(path.join(fake, name), 0o755);
  const env = {
    ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", TMP: run,
    PATH: [fake, path.dirname(process.execPath), "/usr/bin", "/bin"].join(path.delimiter),
  };
  const child = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", String(port)], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
  // 제한 시간(perl alarm)에 걸리거나 멈추라는 신호를 받아도 서버가 남지 않게 한다. 브라우저는 Playwright가 종료 때 닫는다.
  for (const signal of ["SIGALRM", "SIGTERM", "SIGINT"]) process.once(signal, () => { child.kill("SIGKILL"); process.exit(124); });
  let log = "";
  child.stdout.on("data", (d) => { log += d; });
  child.stderr.on("data", (d) => { log += d; });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; ; i += 1) {
    if (child.exitCode !== null || i > 300) throw new Error(`서버가 뜨지 않음: ${log.slice(-800)}`);
    try { if ((await fetch(base)).ok) break; } catch { await new Promise((r) => setTimeout(r, 150)); }
  }
  return {
    base, pid: child.pid, log: () => log,
    answer: (value) => fs.writeFileSync(path.join(run, "next.json"), JSON.stringify(value)),
    lastPrompt: () => { try { return fs.readFileSync(path.join(run, "last-prompt.txt"), "utf8"); } catch { return ""; } },
    rss: async () => {
      const ps = spawn("ps", ["-o", "rss=", "-p", String(child.pid)]);
      let out = ""; for await (const part of ps.stdout) out += part;
      return Math.round(Number(out) / 1024);
    },
    stop: async () => {
      // 이미 끝난 서버면 exit 이벤트가 다시 오지 않으므로 상태를 보며 기다린다.
      const ended = () => child.exitCode !== null || child.signalCode !== null;
      for (let i = 0; i < 100 && !ended(); i += 1) {
        child.kill(i < 40 ? "SIGTERM" : "SIGKILL");
        await new Promise((r) => setTimeout(r, 100));
      }
      fs.rmSync(run, { recursive: true, force: true });
    },
  };
}

export async function post(base, route, body, headers = {}) {
  const started = performance.now();
  const response = await fetch(base + route, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
  const buffer = Buffer.from(await response.arrayBuffer());
  let json = null;
  try { json = JSON.parse(buffer.toString("utf8")); } catch { /* 파일 응답 */ }
  return { status: response.status, buffer, json, ms: performance.now() - started, headers: response.headers };
}

export async function upload(base, route, buffer, fileName) {
  const form = new FormData();
  form.append("file", new File([buffer], fileName));
  const started = performance.now();
  const response = await fetch(base + route, { method: "POST", body: form });
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* 오류 화면 */ }
  return { status: response.status, json, ms: performance.now() - started };
}
