import type { AIProvider } from "@/types";

export interface AIProviderAuthStatus {
  installed: boolean;
  authenticated: boolean;
  authMethod?: string;
  subscriptionType?: string;
  detail?: string;
}

export interface AIAuthStatus {
  localOnly: boolean;
  providers: Record<AIProvider, AIProviderAuthStatus>;
}

export const aiProviderLabels: Record<AIProvider, string> = {
  codex: "Codex",
  "claude-code": "Claude Code",
};

export async function fetchAIAuthStatus(): Promise<AIAuthStatus> {
  const response = await fetch("/api/ai-auth/status", {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error("AI 로그인 상태를 확인하지 못했습니다.");
  }

  return (await response.json()) as AIAuthStatus;
}

function isProviderReady(
  status: AIAuthStatus,
  provider: AIProvider,
): boolean {
  const providerStatus = status.providers[provider];
  return Boolean(providerStatus?.installed && providerStatus.authenticated);
}

// The server falls back from Codex to Claude Code when Codex cannot run
// (not logged in / OpenAI network blocked). Mirror that here so the client
// does not block generation when the fallback provider is usable.
function providerFallbackChain(provider: AIProvider): AIProvider[] {
  return provider === "codex" ? ["codex", "claude-code"] : [provider];
}

export function getAIProviderBlockReason(
  status: AIAuthStatus,
  provider: AIProvider,
): string | null {
  if (!status.localOnly) {
    return "구독 로그인은 이 PC의 localhost에서만 사용할 수 있습니다.";
  }

  const chain = providerFallbackChain(provider);

  // Allow generation as long as any provider in the fallback chain is ready.
  if (chain.some((candidate) => isProviderReady(status, candidate))) {
    return null;
  }

  const primary = chain[0];
  const primaryLabel = aiProviderLabels[primary];
  const primaryStatus = status.providers[primary];

  if (chain.length > 1) {
    const fallbackLabel = aiProviderLabels[chain[1]];
    return `${primaryLabel} 사용이 불가하고 대체 제공자 ${fallbackLabel}도 로그인되어 있지 않습니다. 1단계의 AI 로그인에서 하나 이상 연결해 주세요.`;
  }

  if (!primaryStatus?.installed) {
    return `${primaryLabel} CLI가 설치되어 있지 않습니다.`;
  }

  return `${primaryLabel} 구독 로그인이 필요합니다. 1단계의 AI 로그인에서 연결해 주세요.`;
}
