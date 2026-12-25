import { mkdtemp, rm, writeFile } from "fs/promises";
import os from "os";
import path from "path";

import {
  CliProcessError,
  locateCli,
  runCliProcess,
  sanitizeCliEnvironment,
  spawnVisibleCli,
  type LocatedCli,
} from "@/lib/cli-process";
import { parseModelJson } from "@/lib/tolerant-json";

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

const CODEX_ARGUMENT_ERROR_PATTERNS = [
  /unrecognized arguments?/i,
  /unknown (?:option|argument)s?/i,
  /unexpected argument/i,
  /invalid value for --disable/i,
  /unknown value/i,
] as const;

const CODEX_AUTH_STATUS_PATTERNS = {
  apiKey: /api[-_\s]*key|with[-_\s]*api[-_\s]*key/i,
  chatgpt: /chatgpt|openai/i,
  loggedIn:
    /logged\s*in|authenticated|is\s+logged|login\s+status|active session/i,
  notLoggedIn:
    /not\s+logged\s+in|로그인\s*하지\s*않음|login\s+required|credential[s]?\s+not\s+found/i,
} as const;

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

function looksLikeCodexArgumentError(stderr: string) {
  const text = safeCliDiagnostic(stderr);

  return CODEX_ARGUMENT_ERROR_PATTERNS.some((pattern) => pattern.test(text));
}

function looksLikeConnectivityError(stderr: string) {
  const text = safeCliDiagnostic(stderr).toLowerCase();

  return /os error 10013|10013|failed to connect|connect failed|stream disconnected before completion|액세스 권한|websocket failed|fallback from websocket|wss:\/\/api\.openai\.com|https:\/\/api\.openai\.com|econn|socket|api\.anthropic\.com|anthropic|could not connect|connection refused|timed out/.test(
    text,
  );
}

function looksLikeUsageLimitError(stderr: string) {
  const text = safeCliDiagnostic(stderr).toLowerCase();

  return /usage limit|hit your usage|rate[-\s]?limit|quota|out of credits|purchase more credits|too many requests|\b429\b|insufficient_quota/.test(
    text,
  );
}

function codexModelLabel() {
  return "codex-cli (ChatGPT subscription)";
}

function claudeModelLabel() {
  return "claude-code-cli (claude.ai subscription)";
}

function buildCodexExecArgs({
  schemaPath,
  includeFeatureDisables,
}: {
  schemaPath: string;
  includeFeatureDisables: boolean;
}) {
  return [
    ...CODEX_SECURE_CONFIG_ARGS,
    ...(includeFeatureDisables ? CODEX_DISABLE_TOOL_ARGS : []),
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
}

async function runCodexExec({
  cli,
  prompt,
  tempDirectory,
  schemaPath,
  maxOutputBytes,
  timeoutMs,
}: {
  cli: LocatedCli;
  prompt: string;
  tempDirectory: string;
  schemaPath: string;
  maxOutputBytes: number;
  timeoutMs: number;
}) {
  let finalResult: Awaited<ReturnType<typeof runCliProcess>> | null = null;

  for (const includeFeatureDisables of [true, false]) {
    const args = buildCodexExecArgs({
      schemaPath,
      includeFeatureDisables,
    });
    const result = await runCliProcess({
      cli,
      args,
      cwd: tempDirectory,
      env: sanitizeCliEnvironment(),
      input: prompt,
      maxOutputBytes,
      timeoutMs,
    });

    finalResult = result;

    if (result.exitCode === 0 || !looksLikeCodexArgumentError(result.stderr)) {
      return result;
    }
  }

  return finalResult!;
}

function safeCliDiagnostic(value: string) {
  return stripAnsi(value)
    .replace(/\b(?:sk|sk-ant)-[A-Za-z0-9_-]{12,}\b/g, "[redacted-token]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/(?:[A-Za-z]:\\Users\\|\/Users\/|\/home\/)[^\\/\s]+/g, "[redacted-home]")
    .trim()
    .slice(0, 1200);
}

function parseJsonObject(value: string, listKey?: string): Record<string, unknown> {
  const withoutFence = stripAnsi(value)
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const parsed = parseModelJson(withoutFence, listKey);

  if (parsed) {
    return parsed;
  }

  throw new CliAiError(
    "invalid_output",
    "AI가 보낸 응답을 읽지 못했습니다. 입력한 내용은 그대로 있으니 다시 생성해 주세요.",
    502,
  );
}

/** 응답 형식에서 목록이 들어가는 이름(slides, outline). 목록만 온 응답을 감쌀 때 쓴다. */
function listKeyOf(schema: Record<string, unknown>) {
  const properties = schema.properties;

  if (!properties || typeof properties !== "object") {
    return undefined;
  }

  return Object.entries(properties as Record<string, { type?: unknown }>).find(
    ([, property]) => property?.type === "array",
  )?.[0];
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
  const mentionsApiKey = CODEX_AUTH_STATUS_PATTERNS.apiKey.test(statusText);
  const mentionsChatGpt = CODEX_AUTH_STATUS_PATTERNS.chatgpt.test(statusText);
  const looksLoggedIn = CODEX_AUTH_STATUS_PATTERNS.loggedIn.test(statusText);
  const mentionsNotLoggedIn = CODEX_AUTH_STATUS_PATTERNS.notLoggedIn.test(
    statusText,
  );

  if (result.exitCode !== 0 || mentionsNotLoggedIn) {
    return {
      installed: true,
      authenticated: false,
      detail:
        "ChatGPT 구독 로그인을 확인할 수 없습니다. 브라우저 로그인 후 상태 확인 버튼을 다시 눌러주세요.",
    };
  }

  if (mentionsApiKey) {
    return {
      installed: true,
      authenticated: false,
      authMethod: "api-key",
      detail: "API 키 로그인은 허용되지 않습니다. ChatGPT 브라우저 로그인이 필요합니다.",
    };
  }

  if (result.exitCode === 0 && looksLoggedIn && mentionsChatGpt) {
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
  // 올린 자료 안에 구분 태그가 들어 있으면 그 뒤가 지시문으로 읽힐 수 있다.
  const safeInput = input.replace(/<(?=\s*\/?\s*(?:system_instructions|user_request)\b)/gi, "&lt;");

  return [
    "<system_instructions>",
    instructions,
    "</system_instructions>",
    "",
    "<user_request>",
    safeInput,
    "</user_request>",
    "",
    "Return exactly one JSON object matching the supplied output schema.",
  ].join("\n");
}

function extractClaudeStructuredOutput(stdout: string, listKey?: string) {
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
    return parseJsonObject(structured, listKey);
  }

  if (typeof envelope.result === "string") {
    return parseJsonObject(envelope.result, listKey);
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

// These failures mean the selected provider cannot run in this environment
// (missing CLI, no subscription login, blocked OpenAI/Anthropic network, or a
// hung call). When a fallback provider is available it is worth trying it.
const FALLBACK_ELIGIBLE_ERROR_CODES = new Set<CliAiError["code"]>([
  "cli_not_installed",
  "authentication_required",
  "authentication_not_allowed",
  "cli_timeout",
  "cli_failed",
]);

function isFallbackEligible(error: unknown) {
  return error instanceof CliAiError && FALLBACK_ELIGIBLE_ERROR_CODES.has(error.code);
}

async function runProviderGeneration<T>({
  provider,
  prompt,
  schema,
  serialized,
  timeoutMs,
  maxOutputBytes,
}: {
  provider: CliAiProvider;
  prompt: string;
  schema: Record<string, unknown>;
  serialized: string;
  timeoutMs: number;
  maxOutputBytes: number;
}): Promise<StructuredTextResult<T>> {
  const cli = await requireAuthenticatedCli(provider);
  const tempDirectory = await mkdtemp(path.join(os.tmpdir(), "slideforge-cli-"));

  try {
    let args: string[];
    let schemaPath: string | undefined;

    if (provider === "codex") {
      schemaPath = path.join(tempDirectory, "output-schema.json");
      await writeFile(schemaPath, JSON.stringify(schema), {
        encoding: "utf8",
        mode: 0o600,
      });
      args = [
        ...buildCodexExecArgs({ schemaPath, includeFeatureDisables: true }),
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
      const boundedOutputBytes = Math.min(
        Math.max(maxOutputBytes, 64 * 1024),
        8 * 1024 * 1024,
      );
      const boundedTimeoutMs = Math.min(Math.max(timeoutMs, 10_000), 10 * 60_000);

      if (provider === "codex" && schemaPath) {
        result = await runCodexExec({
          cli,
          prompt,
          schemaPath,
          tempDirectory,
          maxOutputBytes: boundedOutputBytes,
          timeoutMs: boundedTimeoutMs,
        });
      } else {
        result = await runCliProcess({
          cli,
          args,
          cwd: tempDirectory,
          env: sanitizeCliEnvironment(),
          input: prompt,
          maxOutputBytes: boundedOutputBytes,
          timeoutMs: boundedTimeoutMs,
        });
      }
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
      if (looksLikeUsageLimitError(diagnostic)) {
        throw new CliAiError(
          "cli_failed",
          `${providerLabel(provider)} 사용량 한도를 초과했습니다. 잠시 후 다시 시도하거나 다른 제공자로 생성하세요.`,
          502,
        );
      }
      if (looksLikeConnectivityError(diagnostic)) {
        throw new CliAiError(
          "cli_failed",
          `${providerLabel(provider)} 생성이 네트워크/방화벽 정책으로 차단됐습니다. API 서버(WebSocket/HTTPS) 연결을 허용해야 합니다.`,
          502,
        );
      }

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
        ? extractClaudeStructuredOutput(result.stdout, listKeyOf(schema))
        : parseJsonObject(result.stdout, listKeyOf(schema));

    return {
      data: data as T,
      provider,
      model: provider === "codex" ? codexModelLabel() : claudeModelLabel(),
    };
  } finally {
    await rm(tempDirectory, { recursive: true, force: true }).catch(() => undefined);
  }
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

  // Codex is the default provider, but on this machine it frequently fails
  // (not logged in / OpenAI network blocked). When that happens, fall back to
  // an authenticated Claude Code session so slide generation still completes.
  const providersToTry: CliAiProvider[] =
    provider === "codex" ? ["codex", "claude-code"] : [provider];

  let primaryError: unknown;

  for (let index = 0; index < providersToTry.length; index += 1) {
    const current = providersToTry[index];
    const hasNext = index < providersToTry.length - 1;

    try {
      const outcome = await runProviderGeneration<T>({
        provider: current,
        prompt,
        schema,
        serialized,
        timeoutMs,
        maxOutputBytes,
      });

      if (index > 0) {
        console.warn(
          `[SlideForge] ${providerLabel(providersToTry[0])} 생성이 실패하여 ${providerLabel(current)}로 대체 생성했습니다.`,
        );
      }

      return outcome;
    } catch (error) {
      if (index === 0) {
        primaryError = error;
      }

      if (hasNext && isFallbackEligible(error)) {
        console.warn(
          `[SlideForge] ${providerLabel(current)} 생성 실패, 다음 제공자로 우회를 시도합니다: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        continue;
      }

      // Both the selected provider and its fallback are unusable. Surface a
      // single, actionable error that names the originally requested provider.
      if (index > 0) {
        throw new CliAiError(
          "cli_failed",
          `${
            primaryError instanceof CliAiError
              ? primaryError.message
              : `${providerLabel(providersToTry[0])} 생성이 실패했습니다.`
          } 대신 쓸 ${providerLabel(current)}도 사용할 수 없습니다. 구독 로그인과 네트워크 연결을 확인해 주세요.`,
          primaryError instanceof CliAiError ? primaryError.httpStatus : 502,
        );
      }

      throw error;
    }
  }

  // Unreachable: the loop always returns or throws.
  throw (
    primaryError ??
    new CliAiError("cli_failed", "구조화 생성에 실패했습니다.", 502)
  );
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
      : ["auth", "login", "--claudeai"];

  try {
    await spawnVisibleCli(cli, args, {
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
