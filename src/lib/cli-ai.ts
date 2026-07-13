import { mkdtemp, rm, writeFile } from "fs/promises";
import os from "os";
import path from "path";

import {
  CliProcessError,
  locateCli,
  runCliProcess,
  sanitizeCliEnvironment,
  spawnDetachedCli,
  type LocatedCli,
} from "@/lib/cli-process";

export type CliAiProvider = "codex" | "claude-code";

export interface CliAuthStatus {
  installed: boolean;
  authenticated: boolean;
  authMethod?: string;
  subscriptionType?: string;
  detail?: string;
}

export interface AllCliAuthStatuses {
  codex: CliAuthStatus;
  "claude-code": CliAuthStatus;
}

export interface StructuredOutputSchema {
  name?: string;
  strict?: boolean;
  schema?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface GenerateStructuredTextOptions {
  provider?: unknown;
  instructions: string;
  input: string;
  schema: StructuredOutputSchema;
  timeoutMs?: number;
  maxOutputBytes?: number;
}

export interface StructuredTextResult<T> {
  data: T;
  provider: CliAiProvider;
  model: string;
}

const CODEX_SECURE_CONFIG_ARGS = [
  "-c",
  'cli_auth_credentials_store="keyring"',
  "-c",
  'forced_login_method="chatgpt"',
] as const;

// Codex is used only as a structured text model here. Disable every current
// feature that can inspect the host, invoke commands, browse, or load plugins.
const CODEX_DISABLED_FEATURES = [
  "shell_tool",
  "shell_snapshot",
  "apps",
  "browser_use",
  "browser_use_external",
  "browser_use_full_cdp_access",
  "computer_use",
  "in_app_browser",
  "hooks",
  "plugins",
  "image_generation",
  "skill_mcp_dependency_install",
  "workspace_dependencies",
  "code_mode_host",
] as const;

const CODEX_DISABLE_TOOL_ARGS = CODEX_DISABLED_FEATURES.flatMap((feature) => [
  "--disable",
  feature,
]);

const MAX_PROMPT_CHARS = 500_000;
const MAX_SCHEMA_CHARS = 64_000;
const AUTH_STATUS_CACHE_MS = 3_000;
const LOGIN_LAUNCH_COOLDOWN_MS = 30_000;

let authStatusCache:
  | { expiresAt: number; value: AllCliAuthStatuses }
  | undefined;
let authStatusInFlight: Promise<AllCliAuthStatuses> | undefined;
const loginLaunchTimes = new Map<CliAiProvider, number>();
const loginLaunchInFlight = new Map<CliAiProvider, Promise<void>>();

export class CliAiError extends Error {
  readonly code:
    | "invalid_provider"
    | "cli_not_installed"
    | "authentication_required"
    | "authentication_not_allowed"
    | "prompt_too_large"
    | "cli_timeout"
    | "cli_failed"
    | "invalid_output";
  readonly httpStatus: number;

  constructor(
    code: CliAiError["code"],
    message: string,
    httpStatus: number,
  ) {
    super(message);
    this.name = "CliAiError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

function providerLabel(provider: CliAiProvider) {
  return provider === "codex" ? "Codex" : "Claude Code";
}

export function resolveCliAiProvider(requested?: unknown): CliAiProvider {
  const candidate =
    requested === undefined || requested === null || requested === ""
      ? process.env.CLI_AI_PROVIDER ?? "codex"
      : requested;

  if (typeof candidate !== "string") {
    throw new CliAiError(
      "invalid_provider",
      "aiProvider는 codex 또는 claude-code여야 합니다.",
      400,
    );
  }

  const normalized = candidate.trim().toLowerCase();

  if (normalized === "codex") {
    return "codex";
  }

  if (normalized === "claude-code" || normalized === "claude") {
    return "claude-code";
  }

  throw new CliAiError(
    "invalid_provider",
    "aiProvider는 codex 또는 claude-code여야 합니다.",
    400,
  );
}

function cliName(provider: CliAiProvider) {
  return provider === "codex" ? ("codex" as const) : ("claude" as const);
}

function stripAnsi(value: string) {
  // eslint-disable-next-line no-control-regex
  return value.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "");
}

function safeCliDiagnostic(value: string) {
  return stripAnsi(value)
    .replace(/\b(?:sk|sk-ant)-[A-Za-z0-9_-]{12,}\b/g, "[redacted-token]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/(?:[A-Za-z]:\\Users\\|\/Users\/|\/home\/)[^\\/\s]+/g, "[redacted-home]")
    .trim()
    .slice(0, 1200);
}

function parseJsonObject(value: string): Record<string, unknown> {
  const withoutAnsi = stripAnsi(value).trim();
  const withoutFence = withoutAnsi
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  const candidates = [withoutFence];
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");

  if (start >= 0 && end > start) {
    candidates.push(withoutFence.slice(start, end + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;

      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try the next bounded candidate.
    }
  }

  throw new CliAiError(
    "invalid_output",
    "CLI가 유효한 구조화 JSON을 반환하지 않았습니다.",
    502,
  );
}

function stringField(
  record: Record<string, unknown>,
  ...names: string[]
): string | undefined {
  for (const name of names) {
    const value = record[name];

    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return undefined;
}

function booleanField(
  record: Record<string, unknown>,
  ...names: string[]
): boolean | undefined {
  for (const name of names) {
    if (typeof record[name] === "boolean") {
      return record[name] as boolean;
    }
  }

  return undefined;
}

async function findProviderCli(provider: CliAiProvider) {
  return locateCli(cliName(provider));
}

async function codexAuthStatus(cli: LocatedCli): Promise<CliAuthStatus> {
  const result = await runCliProcess({
    cli,
    args: [...CODEX_SECURE_CONFIG_ARGS, "login", "status"],
    cwd: os.tmpdir(),
    env: sanitizeCliEnvironment(),
    maxOutputBytes: 64 * 1024,
    timeoutMs: 15_000,
  });
  const statusText = stripAnsi(`${result.stdout}\n${result.stderr}`);
  const mentionsApiKey = /api[\s_-]*key|with-api-key/i.test(statusText);
  const mentionsChatGpt = /chatgpt/i.test(statusText);

  if (mentionsApiKey) {
    return {
      installed: true,
      authenticated: false,
      authMethod: "api-key",
      detail: "API 키 로그인은 허용되지 않습니다. ChatGPT 브라우저 로그인이 필요합니다.",
    };
  }

  if (result.exitCode === 0 && mentionsChatGpt) {
    return {
      installed: true,
      authenticated: true,
      authMethod: "chatgpt",
      subscriptionType: "ChatGPT subscription",
      detail: "ChatGPT 구독 로그인이 확인되었습니다.",
    };
  }

  return {
    installed: true,
    authenticated: false,
    detail:
      "ChatGPT 구독 로그인을 확인하지 못했습니다. 모호한 인증 상태는 안전을 위해 거부됩니다.",
  };
}

async function claudeAuthStatus(cli: LocatedCli): Promise<CliAuthStatus> {
  const result = await runCliProcess({
    cli,
    args: ["auth", "status", "--json"],
    cwd: os.tmpdir(),
    env: sanitizeCliEnvironment(),
    maxOutputBytes: 64 * 1024,
    timeoutMs: 15_000,
  });

  if (result.exitCode !== 0) {
    return {
      installed: true,
      authenticated: false,
      detail: "Claude Code 구독 로그인을 확인하지 못했습니다.",
    };
  }

  let status: Record<string, unknown>;

  try {
    status = parseJsonObject(result.stdout);
  } catch {
    return {
      installed: true,
      authenticated: false,
      detail:
        "Claude Code 인증 상태가 모호합니다. 최신 CLI에서 다시 로그인해 주세요.",
    };
  }

  const loggedIn = booleanField(status, "loggedIn", "logged_in", "authenticated");
  const authMethod = stringField(status, "authMethod", "auth_method");
  const apiProvider = stringField(status, "apiProvider", "api_provider");
  const subscriptionType = stringField(
    status,
    "subscriptionType",
    "subscription_type",
  );
  const isClaudeAccount = authMethod?.toLowerCase() === "claude.ai";
  const isFirstParty = apiProvider?.toLowerCase() === "firstparty";
  const hasSubscription =
    Boolean(subscriptionType) &&
    !/^(?:none|free|api|api-key|unknown)$/i.test(subscriptionType ?? "");

  if (loggedIn === true && isClaudeAccount && isFirstParty && hasSubscription) {
    return {
      installed: true,
      authenticated: true,
      authMethod: "claude.ai",
      subscriptionType,
      detail: "Claude.ai 구독 로그인이 확인되었습니다.",
    };
  }

  return {
    installed: true,
    authenticated: false,
    ...(authMethod ? { authMethod } : {}),
    ...(subscriptionType ? { subscriptionType } : {}),
    detail:
      "Claude.ai 유료 구독 로그인만 허용됩니다. API 키 또는 타사 제공자 인증은 사용할 수 없습니다.",
  };
}

export async function getCliAuthStatus(
  provider: CliAiProvider,
): Promise<CliAuthStatus> {
  const cli = await findProviderCli(provider);

  if (!cli) {
    return {
      installed: false,
      authenticated: false,
      detail: `${providerLabel(provider)} CLI를 PATH에서 찾지 못했습니다.`,
    };
  }

  try {
    return provider === "codex"
      ? await codexAuthStatus(cli)
      : await claudeAuthStatus(cli);
  } catch (error) {
    return {
      installed: true,
      authenticated: false,
      detail:
        error instanceof CliProcessError && error.code === "timeout"
          ? "CLI 인증 상태 확인 시간이 초과되었습니다."
          : "CLI 인증 상태를 안전하게 확인하지 못했습니다.",
    };
  }
}

export async function getAllCliAuthStatuses(): Promise<AllCliAuthStatuses> {
  if (authStatusCache && authStatusCache.expiresAt > Date.now()) {
    return authStatusCache.value;
  }

  if (authStatusInFlight) {
    return authStatusInFlight;
  }

  authStatusInFlight = Promise.all([
    getCliAuthStatus("codex"),
    getCliAuthStatus("claude-code"),
  ]).then(([codex, claudeCode]) => {
    const value = { codex, "claude-code": claudeCode };
    authStatusCache = { expiresAt: Date.now() + AUTH_STATUS_CACHE_MS, value };
    return value;
  });

  try {
    return await authStatusInFlight;
  } finally {
    authStatusInFlight = undefined;
  }
}

export function invalidateCliAuthStatusCache() {
  authStatusCache = undefined;
}

async function requireAuthenticatedCli(provider: CliAiProvider) {
  const [cli, status] = await Promise.all([
    findProviderCli(provider),
    getCliAuthStatus(provider),
  ]);

  if (!cli || !status.installed) {
    throw new CliAiError(
      "cli_not_installed",
      `${providerLabel(provider)} CLI가 설치되어 있지 않거나 PATH에서 찾을 수 없습니다.`,
      503,
    );
  }

  if (!status.authenticated) {
    const forbiddenMethod =
      status.authMethod === "api-key" ||
      (provider === "claude-code" &&
        status.authMethod !== undefined &&
        status.authMethod !== "claude.ai");

    throw new CliAiError(
      forbiddenMethod
        ? "authentication_not_allowed"
        : "authentication_required",
      forbiddenMethod
        ? `${providerLabel(provider)}의 API 키/타사 인증은 허용되지 않습니다. 구독 계정으로 브라우저 로그인해 주세요.`
        : `${providerLabel(provider)} 구독 로그인이 필요합니다. 로컬 로그인 화면에서 브라우저 로그인을 시작해 주세요.`,
      forbiddenMethod ? 403 : 401,
    );
  }

  return cli;
}

function unwrapSchema(schema: StructuredOutputSchema) {
  const unwrapped = schema.schema ?? schema;
  const serialized = JSON.stringify(unwrapped);

  if (serialized.length > MAX_SCHEMA_CHARS) {
    throw new CliAiError(
      "prompt_too_large",
      "구조화 출력 스키마가 허용 크기를 초과했습니다.",
      413,
    );
  }

  return { schema: unwrapped, serialized };
}

function buildPrompt(instructions: string, input: string) {
  return [
    "<system_instructions>",
    instructions,
    "</system_instructions>",
    "",
    "<user_request>",
    input,
    "</user_request>",
    "",
    "Return exactly one JSON object matching the supplied output schema.",
  ].join("\n");
}

function extractClaudeStructuredOutput(stdout: string) {
  const envelope = parseJsonObject(stdout);

  if (envelope.is_error === true) {
    throw new CliAiError(
      "cli_failed",
      "Claude Code가 요청을 완료하지 못했습니다.",
      502,
    );
  }

  const structured = envelope.structured_output ?? envelope.structuredOutput;

  if (structured && typeof structured === "object" && !Array.isArray(structured)) {
    return structured as Record<string, unknown>;
  }

  if (typeof structured === "string") {
    return parseJsonObject(structured);
  }

  if (typeof envelope.result === "string") {
    return parseJsonObject(envelope.result);
  }

  if (
    envelope.result &&
    typeof envelope.result === "object" &&
    !Array.isArray(envelope.result)
  ) {
    return envelope.result as Record<string, unknown>;
  }

  // Some Claude Code versions return the schema object directly.
  if (!("type" in envelope && "session_id" in envelope)) {
    return envelope;
  }

  throw new CliAiError(
    "invalid_output",
    "Claude Code 응답에서 구조화 출력을 찾지 못했습니다.",
    502,
  );
}

export async function generateStructuredText<T>({
  provider: requestedProvider,
  instructions,
  input,
  schema: schemaInput,
  timeoutMs = 240_000,
  maxOutputBytes = 2 * 1024 * 1024,
}: GenerateStructuredTextOptions): Promise<StructuredTextResult<T>> {
  const provider = resolveCliAiProvider(requestedProvider);
  const prompt = buildPrompt(instructions, input);

  if (prompt.length > MAX_PROMPT_CHARS) {
    throw new CliAiError(
      "prompt_too_large",
      "생성 요청이 로컬 CLI 허용 크기를 초과했습니다.",
      413,
    );
  }

  const { schema, serialized } = unwrapSchema(schemaInput);
  const cli = await requireAuthenticatedCli(provider);
  const tempDirectory = await mkdtemp(path.join(os.tmpdir(), "slideforge-cli-"));

  try {
    let args: string[];

    if (provider === "codex") {
      const schemaPath = path.join(tempDirectory, "output-schema.json");
      await writeFile(schemaPath, JSON.stringify(schema), {
        encoding: "utf8",
        mode: 0o600,
      });
      args = [
        ...CODEX_SECURE_CONFIG_ARGS,
        ...CODEX_DISABLE_TOOL_ARGS,
        "--ask-for-approval",
        "never",
        "exec",
        "-",
        "--sandbox",
        "read-only",
        "--ephemeral",
        "--output-schema",
        schemaPath,
        "--color",
        "never",
        "--skip-git-repo-check",
        "--ignore-user-config",
        "--ignore-rules",
      ];
    } else {
      args = [
        "-p",
        "--output-format",
        "json",
        "--json-schema",
        serialized,
        "--no-session-persistence",
        "--safe-mode",
        "--tools=",
      ];
    }

    let result;

    try {
      result = await runCliProcess({
        cli,
        args,
        cwd: tempDirectory,
        env: sanitizeCliEnvironment(),
        input: prompt,
        maxOutputBytes: Math.min(Math.max(maxOutputBytes, 64 * 1024), 8 * 1024 * 1024),
        timeoutMs: Math.min(Math.max(timeoutMs, 10_000), 10 * 60_000),
      });
    } catch (error) {
      if (error instanceof CliProcessError && error.code === "timeout") {
        throw new CliAiError(
          "cli_timeout",
          `${providerLabel(provider)} 생성 시간이 초과되었습니다.`,
          504,
        );
      }

      throw new CliAiError(
        "cli_failed",
        `${providerLabel(provider)} CLI를 안전하게 실행하지 못했습니다.`,
        502,
      );
    }

    if (result.exitCode !== 0) {
      const diagnostic = safeCliDiagnostic(result.stderr);

      console.error(
        `[SlideForge] ${providerLabel(provider)} exited with code ${result.exitCode}${
          diagnostic ? `: ${diagnostic}` : "."
        }`,
      );

      throw new CliAiError(
        "cli_failed",
        `${providerLabel(provider)} CLI 생성 요청이 실패했습니다. CLI 버전과 구독 로그인을 확인해 주세요.`,
        502,
      );
    }

    const data =
      provider === "claude-code"
        ? extractClaudeStructuredOutput(result.stdout)
        : parseJsonObject(result.stdout);

    return {
      data: data as T,
      provider,
      model:
        provider === "codex"
          ? "codex-cli (ChatGPT subscription)"
          : "claude-code-cli (claude.ai subscription)",
    };
  } finally {
    await rm(tempDirectory, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function startCliBrowserLogin(provider: CliAiProvider) {
  const existingLaunch = loginLaunchInFlight.get(provider);

  if (existingLaunch) {
    return existingLaunch;
  }

  const lastLaunchAt = loginLaunchTimes.get(provider);

  if (
    lastLaunchAt !== undefined &&
    Date.now() - lastLaunchAt < LOGIN_LAUNCH_COOLDOWN_MS
  ) {
    return;
  }

  const launch = launchCliBrowserLogin(provider);
  loginLaunchInFlight.set(provider, launch);

  try {
    await launch;
  } finally {
    if (loginLaunchInFlight.get(provider) === launch) {
      loginLaunchInFlight.delete(provider);
    }
  }
}

async function launchCliBrowserLogin(provider: CliAiProvider) {
  invalidateCliAuthStatusCache();
  const cli = await findProviderCli(provider);

  if (!cli) {
    throw new CliAiError(
      "cli_not_installed",
      `${providerLabel(provider)} CLI가 설치되어 있지 않거나 PATH에서 찾을 수 없습니다.`,
      503,
    );
  }

  const args =
    provider === "codex"
      ? [...CODEX_SECURE_CONFIG_ARGS, "login"]
      : ["auth", "login"];

  try {
    await spawnDetachedCli(cli, args, {
      cwd: os.tmpdir(),
      env: sanitizeCliEnvironment(),
    });
    loginLaunchTimes.set(provider, Date.now());
  } catch {
    throw new CliAiError(
      "cli_failed",
      `${providerLabel(provider)} 브라우저 로그인을 시작하지 못했습니다.`,
      502,
    );
  }
}

export async function logoutCli(provider: CliAiProvider) {
  invalidateCliAuthStatusCache();
  loginLaunchTimes.delete(provider);
  const cli = await findProviderCli(provider);

  if (!cli) {
    throw new CliAiError(
      "cli_not_installed",
      `${providerLabel(provider)} CLI가 설치되어 있지 않거나 PATH에서 찾을 수 없습니다.`,
      503,
    );
  }

  let result;

  try {
    result = await runCliProcess({
      cli,
      args:
        provider === "codex"
          ? [...CODEX_SECURE_CONFIG_ARGS, "logout"]
          : ["auth", "logout"],
      cwd: os.tmpdir(),
      env: sanitizeCliEnvironment(),
      maxOutputBytes: 64 * 1024,
      timeoutMs: 20_000,
    });
  } catch {
    throw new CliAiError(
      "cli_failed",
      `${providerLabel(provider)} 로그아웃을 완료하지 못했습니다.`,
      502,
    );
  }

  if (result.exitCode !== 0) {
    throw new CliAiError(
      "cli_failed",
      `${providerLabel(provider)} 로그아웃을 완료하지 못했습니다.`,
      502,
    );
  }

  invalidateCliAuthStatusCache();
}

export function publicCliAiError(error: unknown) {
  if (error instanceof CliAiError) {
    return { status: error.httpStatus, error: error.message, code: error.code };
  }

  return {
    status: 500,
    error: "로컬 AI CLI 처리 중 알 수 없는 오류가 발생했습니다.",
    code: "unknown_error",
  };
}
