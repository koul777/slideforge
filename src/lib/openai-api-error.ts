export function parseOpenAIApiError(detail?: string, fallback = "OpenAI API 호출에 실패했습니다.") {
  if (!detail?.trim()) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(detail) as {
      error?: { code?: string; message?: string };
    };

    const code = parsed.error?.code;
    const message = parsed.error?.message ?? "";

    if (code === "invalid_api_key") {
      return [
        "OpenAI API 키가 유효하지 않습니다.",
        "`.env` 또는 `.env.local`의 `OPENAI_API_KEY=` 값을 확인하세요. `.env.local`이 있으면 `.env`보다 우선 적용됩니다.",
        "https://platform.openai.com/api-keys 에서 새 키를 발급한 뒤 서버를 재시작하세요. 키는 따옴표 없이 `sk-`로 시작하는 전체 문자열입니다.",
      ].join(" ");
    }

    if (code === "insufficient_quota") {
      return [
        "OpenAI API 사용 한도(quota)에 걸렸습니다.",
        "ChatGPT Plus/크레딧과 API 결제는 별개입니다. platform.openai.com → Settings → Billing → Usage에서 이 API 키(sk-proj…)가 속한 조직의 API 잔액·월 한도를 확인하세요.",
        "결제 수단 미등록, 월 지출 한도 $0, 또는 API 크레딧 소진일 수 있습니다.",
      ].join(" ");
    }

    if (code === "rate_limit_exceeded") {
      return "OpenAI 요청 한도에 걸렸습니다. 잠시 후 다시 시도해 주세요.";
    }

    if (message) {
      return message.slice(0, 280);
    }
  } catch {
    if (detail.length < 300) {
      return detail;
    }
  }

  return fallback;
}

export function getApiErrorMessage(data: { error?: string; detail?: string }, fallback?: string) {
  const fromDetail = parseOpenAIApiError(data.detail, "");

  if (fromDetail) {
    return fromDetail;
  }

  return data.error || fallback || "요청에 실패했습니다.";
}
