interface ApiErrorPayload {
  error?: string;
  detail?: string;
}

function safeMessage(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized ? normalized.slice(0, 300) : null;
}

export function getApiErrorMessage(data: ApiErrorPayload, fallback = "요청에 실패했습니다.") {
  const direct = safeMessage(data.error);

  if (direct) {
    return direct;
  }

  if (data.detail) {
    try {
      const parsed = JSON.parse(data.detail) as {
        error?: string | { message?: string };
        message?: string;
      };
      const nested =
        typeof parsed.error === "string"
          ? parsed.error
          : parsed.error?.message ?? parsed.message;
      const parsedMessage = safeMessage(nested);

      if (parsedMessage) {
        return parsedMessage;
      }
    } catch {
      const detail = safeMessage(data.detail);

      if (detail) {
        return detail;
      }
    }
  }

  return fallback;
}
