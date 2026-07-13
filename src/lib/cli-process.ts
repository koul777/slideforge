import { spawn } from "child_process";
import { constants as fsConstants } from "fs";
import { access, readFile } from "fs/promises";
import path from "path";

export type SupportedCli = "codex" | "claude";

export interface LocatedCli {
  cli: SupportedCli;
  executablePath: string;
  kind: "native" | "powershell" | "cmd";
}

export interface CliProcessResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface RunCliProcessOptions {
  args: readonly string[];
  cli: LocatedCli;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  input?: string;
  maxOutputBytes?: number;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_OUTPUT_BYTES = 512 * 1024;
const TERMINATION_GRACE_MS = 5_000;

function ignoreProcessError() {
  // A process can report a late error after its caller has already timed out.
}

const SAFE_ENV_NAMES = new Set([
  "APPDATA",
  "COMSPEC",
  "HOME",
  "LOCALAPPDATA",
  "PATH",
  "PATHEXT",
  "PROGRAMDATA",
  "SYSTEMROOT",
  "TEMP",
  "TMP",
  "USERPROFILE",
  "WINDIR",
]);

/**
 * Build a minimal child environment. API keys, provider routing, proxy settings,
 * repository credentials, and every unrelated application secret are omitted by
 * construction rather than maintained as a fragile denylist.
 */
export function sanitizeCliEnvironment(
  source: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const clean = {} as NodeJS.ProcessEnv;

  for (const [key, value] of Object.entries(source)) {
    const normalizedKey = key.toUpperCase();
    const isLocale =
      normalizedKey === "LANG" ||
      normalizedKey === "LANGUAGE" ||
      normalizedKey === "LC_ALL" ||
      normalizedKey.startsWith("LC_") ||
      normalizedKey === "TZ";

    if (!SAFE_ENV_NAMES.has(normalizedKey) && !isLocale) {
      continue;
    }

    clean[key] = value;
  }

  clean.NO_COLOR = "1";
  return clean;
}

function candidateNames(cli: SupportedCli) {
  if (process.platform !== "win32") {
    return [cli];
  }

  // PowerShell shims are preferable to cmd.exe shims because arguments retain
  // their boundaries. The launcher below still uses an encoded, constant bridge
  // for both kinds and never interpolates user text into a shell command.
  return [`${cli}.exe`, `${cli}.com`, `${cli}.cmd`, `${cli}.bat`, `${cli}.ps1`];
}

async function isAccessibleFile(filePath: string) {
  try {
    await access(
      filePath,
      process.platform === "win32" ? fsConstants.F_OK : fsConstants.X_OK,
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * npm installs Windows CLIs as `.cmd`/`.ps1` shims that re-forward arguments to
 * a nested native `<pkg>/bin/<name>.exe`. That extra hop mangles arguments that
 * contain double quotes (e.g. an inline JSON schema), so when a shim points at a
 * real native binary we resolve it and launch that binary directly. Shims that
 * only run `node <script>.js` (no standalone native binary) are left untouched.
 */
async function resolveNativeExecutable(shimPath: string): Promise<string | null> {
  let content: string;

  try {
    content = await readFile(shimPath, "utf8");
  } catch {
    return null;
  }

  const shimDir = path.dirname(shimPath);
  const matches = content.match(/[^"'\s]*\.exe/gi) ?? [];

  for (const raw of matches) {
    if (path.basename(raw).toLowerCase() === "node.exe") {
      continue;
    }

    const cleaned = raw
      .replace(/%dp0%[\\/]?/gi, "")
      .replace(/\$basedir[\\/]?/gi, "")
      .replace(/^["']|["']$/g, "");

    if (!cleaned || cleaned.toLowerCase() === ".exe") {
      continue;
    }

    const candidate = path.isAbsolute(cleaned)
      ? cleaned
      : path.resolve(shimDir, cleaned);

    if (await isAccessibleFile(candidate)) {
      return candidate;
    }
  }

  return null;
}

/** Locate only a known CLI name on PATH; the current directory is intentionally not searched. */
export async function locateCli(
  cli: SupportedCli,
  env: NodeJS.ProcessEnv = process.env,
): Promise<LocatedCli | null> {
  const pathValue = env.PATH ?? env.Path ?? env.path ?? "";
  const pathEntries = pathValue
    .split(path.delimiter)
    .map((entry) => entry.trim().replace(/^"|"$/g, ""))
    .filter(Boolean);

  for (const directory of pathEntries) {
    for (const name of candidateNames(cli)) {
      const executablePath = path.resolve(directory, name);

      if (!(await isAccessibleFile(executablePath))) {
        continue;
      }

      const extension = path.extname(executablePath).toLowerCase();

      if (extension === ".cmd" || extension === ".bat" || extension === ".ps1") {
        // Prefer the native binary the shim wraps so quoted arguments survive.
        const nativePath = await resolveNativeExecutable(executablePath);

        if (nativePath) {
          return { cli, executablePath: nativePath, kind: "native" };
        }
      }

      const kind =
        extension === ".ps1"
          ? "powershell"
          : extension === ".cmd" || extension === ".bat"
            ? "cmd"
            : "native";

      return { cli, executablePath, kind };
    }
  }

  return null;
}

function getPowerShellPath(env: NodeJS.ProcessEnv) {
  const systemRoot = env.SystemRoot ?? env.SYSTEMROOT;

  if (systemRoot) {
    return path.join(
      systemRoot,
      "System32",
      "WindowsPowerShell",
      "v1.0",
      "powershell.exe",
    );
  }

  return "powershell.exe";
}

const POWERSHELL_BRIDGE = `
$ErrorActionPreference = "Stop"
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding = $utf8
[Console]::OutputEncoding = $utf8
$OutputEncoding = $utf8
$target = $env:SLIDEFORGE_CLI_TARGET
$encodedArgs = $env:SLIDEFORGE_CLI_ARGS_B64
$argsJson = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encodedArgs))
$cliArgs = [string[]](ConvertFrom-Json -InputObject $argsJson)
Remove-Item Env:SLIDEFORGE_CLI_TARGET -ErrorAction SilentlyContinue
Remove-Item Env:SLIDEFORGE_CLI_ARGS_B64 -ErrorAction SilentlyContinue
$stdinText = [Console]::In.ReadToEnd()
if ($stdinText.Length -gt 0) {
  $stdinText | & $target @cliArgs
} else {
  & $target @cliArgs
}
exit $LASTEXITCODE
`.trim();

const POWERSHELL_BRIDGE_B64 = Buffer.from(POWERSHELL_BRIDGE, "utf16le").toString(
  "base64",
);

function prepareLaunch(
  cli: LocatedCli,
  args: readonly string[],
  baseEnv: NodeJS.ProcessEnv,
) {
  if (process.platform !== "win32" || cli.kind === "native") {
    return {
      command: cli.executablePath,
      args: [...args],
      shell: false,
      env: baseEnv,
    };
  }

  if (cli.kind === "cmd") {
    return {
      command: cli.executablePath,
      args: [...args],
      shell: true,
      env: baseEnv,
    };
  }

  // npm installs Windows CLIs as .ps1/.cmd shims. Use a fixed encoded bridge
  // and pass the target/argument vector through private environment variables;
  // this avoids shell interpolation of schemas or prompts.
  const env = {
    ...baseEnv,
    SLIDEFORGE_CLI_TARGET: cli.executablePath,
    SLIDEFORGE_CLI_ARGS_B64: Buffer.from(JSON.stringify(args), "utf8").toString(
      "base64",
    ),
  };

  return {
      command: getPowerShellPath(baseEnv),
      args: [
        "-NoLogo",
        "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-EncodedCommand",
      POWERSHELL_BRIDGE_B64,
      ],
      shell: false,
      env,
  };
}

function terminateProcessTree(pid: number | undefined) {
  if (!pid) {
    return;
  }

  if (process.platform === "win32") {
    const killer = spawn("taskkill.exe", ["/pid", String(pid), "/t", "/f"], {
      stdio: "ignore",
      windowsHide: true,
    });
    killer.once("error", ignoreProcessError);
    killer.unref();
    return;
  }

  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // The process may already have exited.
    }
  }
}

export class CliProcessError extends Error {
  readonly code: "spawn_failed" | "timeout" | "output_limit";

  constructor(
    code: CliProcessError["code"],
    message: string,
  ) {
    super(message);
    this.name = "CliProcessError";
    this.code = code;
  }
}

export async function runCliProcess({
  args,
  cli,
  cwd,
  env = sanitizeCliEnvironment(),
  input,
  maxOutputBytes = DEFAULT_MAX_OUTPUT_BYTES,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: RunCliProcessOptions): Promise<CliProcessResult> {
  const launch = prepareLaunch(cli, args, env);

  return new Promise<CliProcessResult>((resolve, reject) => {
    const child = spawn(launch.command, launch.args, {
      cwd,
      detached: process.platform !== "win32",
      env: launch.env,
      shell: launch.shell,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let outputBytes = 0;
    let terminalError: CliProcessError | null = null;
    let terminationTimer: NodeJS.Timeout | undefined;
    let settled = false;

    function cleanup() {
      clearTimeout(timeoutTimer);

      if (terminationTimer) {
        clearTimeout(terminationTimer);
      }

      child.stdout.removeListener("data", onStdoutData);
      child.stderr.removeListener("data", onStderrData);
      child.stdin.removeListener("error", onStdinError);
      child.removeListener("error", onChildError);
      child.removeListener("close", onChildClose);
    }

    function settleWithError(error: CliProcessError) {
      if (settled) {
        return;
      }

      settled = true;
      cleanup();
      child.stdin.once("error", ignoreProcessError);
      child.once("error", ignoreProcessError);
      child.stdin.destroy();
      child.stdout.destroy();
      child.stderr.destroy();
      reject(error);
    }

    function settleWithResult(code: number | null) {
      if (settled) {
        return;
      }

      settled = true;
      cleanup();
      resolve({
        exitCode: code ?? -1,
        stdout: Buffer.concat(stdoutChunks).toString("utf8"),
        stderr: Buffer.concat(stderrChunks).toString("utf8"),
      });
    }

    function terminateWithError(error: CliProcessError) {
      if (terminalError || settled) {
        return;
      }

      terminalError = error;
      terminateProcessTree(child.pid);
      terminationTimer = setTimeout(() => {
        // A termination command can fail, and a child can fail to emit `close`.
        // Retry once, then detach resources and settle independently of it.
        terminateProcessTree(child.pid);
        settleWithError(error);
      }, TERMINATION_GRACE_MS);
      terminationTimer.unref();
    }

    function collect(target: Buffer[], chunk: Buffer | string) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      outputBytes += buffer.length;

      if (outputBytes > maxOutputBytes && !terminalError) {
        terminateWithError(
          new CliProcessError(
            "output_limit",
            `CLI output exceeded the ${maxOutputBytes}-byte limit.`,
          ),
        );
        return;
      }

      if (!terminalError) {
        target.push(buffer);
      }
    }

    function onStdoutData(chunk: Buffer | string) {
      collect(stdoutChunks, chunk);
    }

    function onStderrData(chunk: Buffer | string) {
      collect(stderrChunks, chunk);
    }

    function onStdinError() {
      // A fast-failing CLI can close stdin before Node finishes writing.
    }

    function onChildError(error: Error) {
      settleWithError(
        terminalError ?? new CliProcessError("spawn_failed", error.message),
      );
    }

    function onChildClose(code: number | null) {
      if (terminalError) {
        settleWithError(terminalError);
        return;
      }

      settleWithResult(code);
    }

    const timeoutTimer = setTimeout(() => {
      terminateWithError(
        new CliProcessError(
          "timeout",
          `CLI process exceeded its ${timeoutMs}ms timeout.`,
        ),
      );
    }, timeoutMs);
    timeoutTimer.unref();

    child.stdout.on("data", onStdoutData);
    child.stderr.on("data", onStderrData);
    child.once("error", onChildError);
    child.once("close", onChildClose);
    child.stdin.on("error", onStdinError);
    child.stdin.end(input ?? "");
  });
}

export async function spawnDetachedCli(
  cli: LocatedCli,
  args: readonly string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
) {
  const baseEnv = options.env ?? sanitizeCliEnvironment();
  const launch = prepareLaunch(cli, args, baseEnv);

  await new Promise<void>((resolve, reject) => {
    const child = spawn(launch.command, launch.args, {
      cwd: options.cwd,
      detached: true,
      env: launch.env,
      shell: launch.shell,
      stdio: "ignore",
      windowsHide: true,
    });

    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

export async function spawnVisibleCli(
  cli: LocatedCli,
  args: readonly string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
) {
  const baseEnv = options.env ?? sanitizeCliEnvironment();
  const launch = prepareLaunch(cli, args, baseEnv);

  await new Promise<void>((resolve, reject) => {
    const child = spawn(launch.command, launch.args, {
      cwd: options.cwd,
      detached: false,
      env: launch.env,
      shell: launch.shell,
      stdio: "inherit",
      windowsHide: false,
    });

    child.once("error", reject);
    child.once("spawn", () => {
      resolve();
    });
  });
}
