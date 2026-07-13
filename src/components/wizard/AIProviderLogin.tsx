"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  aiProviderLabels,
  fetchAIAuthStatus,
  type AIAuthStatus,
} from "@/lib/ai-auth-client";
import { cn } from "@/lib/utils";
import { useSlideStore } from "@/store/useSlideStore";
import type { AIProvider } from "@/types";

const providers: AIProvider[] = ["codex", "claude-code"];

const providerDescriptions: Record<AIProvider, string> = {
  codex: "ChatGPT 구독으로 Codex CLI를 사용합니다. OPENAI_API_KEY는 사용하지 않습니다.",
  "claude-code": "Claude Pro/Max 구독으로 Claude Code를 사용합니다. API 키는 사용하지 않습니다.",
};

function safeSubscriptionLabel(value?: string) {
  if (!value || !/^[a-z0-9 ._+-]{1,40}$/i.test(value)) {
    return null;
  }

  return value;
}

export function AIProviderLogin() {
  const { aiProvider, setAIProvider } = useSlideStore((state) => ({
    aiProvider: state.aiProvider,
    setAIProvider: state.setAIProvider,
  }));
  const [status, setStatus] = useState<AIAuthStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingProvider, setPendingProvider] = useState<AIProvider | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const next = await fetchAIAuthStatus();
      setStatus(next);
      setMessage((current) => {
        if (pendingProvider && next.providers[pendingProvider]?.authenticated) {
          return `${aiProviderLabels[pendingProvider]} 구독 연결이 완료되었습니다.`;
        }

        return current;
      });

      if (pendingProvider && next.providers[pendingProvider]?.authenticated) {
        setPendingProvider(null);
      }
    } catch {
      setStatus(null);
    } finally {
      setIsLoading(false);
    }
  }, [pendingProvider]);

  useEffect(() => {
    void refreshStatus();
    const interval = window.setInterval(
      () => void refreshStatus(),
      pendingProvider ? 2000 : 30000,
    );

    return () => window.clearInterval(interval);
  }, [pendingProvider, refreshStatus]);

  useEffect(() => {
    if (!pendingProvider) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setPendingProvider(null);
      setMessage(
        "로그인 확인 시간이 끝났습니다. 브라우저에서 로그인을 마친 뒤 상태 새로고침 또는 로그인 버튼을 다시 눌러 주세요.",
      );
    }, 120_000);

    return () => window.clearTimeout(timeout);
  }, [pendingProvider]);

  const remoteBlocked = status ? !status.localOnly : false;
  const selectedStatus = status?.providers[aiProvider];
  const selectedReady = Boolean(selectedStatus?.installed && selectedStatus.authenticated);
  const summary = useMemo(() => {
    if (isLoading) {
      return "로컬 CLI 상태를 확인하는 중입니다.";
    }

    if (!status) {
      return "로컬 AI 로그인 서비스에 연결하지 못했습니다.";
    }

    if (!status.localOnly) {
      return "보안을 위해 localhost에서만 구독 로그인을 연결할 수 있습니다.";
    }

    return selectedReady
      ? `${aiProviderLabels[aiProvider]} 구독으로 생성할 준비가 되었습니다.`
      : `${aiProviderLabels[aiProvider]}를 사용하려면 아래에서 로그인해 주세요.`;
  }, [aiProvider, isLoading, selectedReady, status]);

  const handleAuthAction = async (provider: AIProvider, action: "login" | "logout") => {
    setMessage(null);
    setPendingProvider(provider);

    try {
      const response = await fetch(`/api/ai-auth/${action}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SlideForge-Local-Auth": "1",
        },
        body: JSON.stringify({ provider }),
      });

      if (!response.ok) {
        throw new Error();
      }

      if (action === "login") {
        setAIProvider(provider);
        setMessage(
          `${aiProviderLabels[provider]} 공식 로그인 창을 열었습니다. 브라우저에서 완료하면 자동으로 확인합니다.`,
        );
      } else {
        setMessage(`${aiProviderLabels[provider]} 연결을 해제했습니다.`);
        setPendingProvider(null);
        await refreshStatus();
      }
    } catch {
      setPendingProvider(null);
      setMessage(
        action === "login"
          ? "로그인 창을 열지 못했습니다. 로컬 서버와 CLI 설치 상태를 확인해 주세요."
          : "로그아웃 요청을 완료하지 못했습니다.",
      );
    }
  };

  return (
    <section className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow text-ember">Local subscription AI</p>
          <h2 className="mt-1 text-base font-bold text-ink-950">Codex 또는 Claude Code 로그인</h2>
          <p className="mt-1 text-sm leading-6 text-ink-950/55">{summary}</p>
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold",
            selectedReady
              ? "bg-emerald-50 text-emerald-700"
              : "bg-amber-50 text-amber-700",
          )}
        >
          {selectedReady ? "연결됨" : "로그인 필요"}
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {providers.map((provider) => {
          const providerStatus = status?.providers[provider];
          const active = aiProvider === provider;
          const installed = Boolean(providerStatus?.installed);
          const authenticated = Boolean(providerStatus?.authenticated);
          const subscription = safeSubscriptionLabel(providerStatus?.subscriptionType);
          const pending = pendingProvider === provider;

          return (
            <div
              key={provider}
              className={cn(
                "rounded-xl border p-4 transition",
                active ? "border-ember bg-ember-tint/45" : "border-hairline bg-paper/50",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  className="min-w-0 text-left"
                  onClick={() => setAIProvider(provider)}
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        "h-3.5 w-3.5 rounded-full border",
                        active ? "border-ember bg-ember" : "border-ink-950/20 bg-white",
                      )}
                    />
                    <span className="font-semibold text-ink-950">{aiProviderLabels[provider]}</span>
                  </span>
                  <span className="mt-1.5 block text-xs leading-5 text-ink-950/50">
                    {providerDescriptions[provider]}
                  </span>
                </button>
                <span
                  className={cn(
                    "flex-none rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    authenticated
                      ? "bg-emerald-50 text-emerald-700"
                      : installed
                        ? "bg-amber-50 text-amber-700"
                        : "bg-slate-100 text-slate-500",
                  )}
                >
                  {authenticated ? "로그인됨" : installed ? "로그아웃됨" : "CLI 없음"}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-ink-950/45">
                  {authenticated
                    ? subscription
                      ? `구독: ${subscription}`
                      : "구독 계정 연결됨"
                    : installed
                      ? "로컬 CLI 설치됨"
                      : "먼저 CLI를 설치해야 합니다"}
                </p>
                {authenticated ? (
                  <Button
                    disabled={pending || remoteBlocked}
                    onClick={() => void handleAuthAction(provider, "logout")}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    {pending ? "확인 중..." : "로그아웃"}
                  </Button>
                ) : (
                  <Button
                    disabled={!installed || pending || remoteBlocked}
                    onClick={() => void handleAuthAction(provider, "login")}
                    size="sm"
                    type="button"
                    variant={active ? "ember" : "secondary"}
                  >
                    {pending ? "로그인 확인 중..." : "구독 로그인"}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-4 rounded-lg bg-paper-soft px-3 py-2 text-xs leading-5 text-ink-950/55">
        비밀번호와 인증 코드는 OpenAI 또는 Anthropic의 공식 브라우저 화면에만 입력합니다.
        SlideForge는 비밀번호·토큰을 받거나 저장하지 않으며, 이 PC의 localhost에서만 로그인 상태를 확인합니다.
      </p>
      {message ? <p className="mt-2 text-xs font-medium text-ink-950/65">{message}</p> : null}
    </section>
  );
}
