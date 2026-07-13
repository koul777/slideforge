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

export function getAIProviderBlockReason(
  status: AIAuthStatus,
  provider: AIProvider,
): string | null {
  const label = aiProviderLabels[provider];
  const providerStatus = status.providers[provider];

  if (!status.localOnly) {
    return "구독 로그인은 이 PC의 localhost에서만 사용할 수 있습니다.";
  }

  if (!providerStatus?.installed) {
    return `${label} CLI가 설치되어 있지 않습니다.`;
  }

  if (!providerStatus.authenticated) {
    return `${label} 구독 로그인이 필요합니다. 1단계의 AI 로그인에서 연결해 주세요.`;
  }

  return null;
}
