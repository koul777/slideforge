import type { CliAiProvider } from "@/lib/cli-ai";

export const LOCAL_AUTH_HEADER = "x-slideforge-local-auth";
export const LOCAL_AUTH_HEADER_VALUE = "1";

function normalizedHostname(hostname: string) {
  return hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
}

function isLoopbackHostname(hostname: string) {
  const normalized = normalizedHostname(hostname);

  if (normalized === "localhost" || normalized === "::1") {
    return true;
  }

  if (normalized.startsWith("::ffff:")) {
    return isLoopbackHostname(normalized.slice("::ffff:".length));
  }

  const octets = normalized.split(".");

  return (
    octets.length === 4 &&
    octets.every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255) &&
    Number(octets[0]) === 127
  );
}

function parseHostHeader(host: string, protocol: string) {
  try {
    return new URL(`${protocol}//${host}`);
  } catch {
    return null;
  }
}

/**
 * 다른 웹사이트가 사용자의 브라우저를 시켜 이 앱에 보낸 요청을 막는다.
 * AI를 쓰지 않는 기능(내보내기, 파일 읽기, 팀 브랜드)에도 쓰므로 CLI_AI_AUTH_DISABLED와는 상관없다.
 */
export function rejectForeignRequest(request: Request): Response | null {
  return validateRequestOrigin(request)
    ? Response.json({ error: "SlideForge 화면에서 보낸 요청만 처리합니다." }, { status: 403 })
    : null;
}

export function validateLocalAuthRequest(
  request: Request,
  options: { mutation?: boolean } = {},
): string | null {
  if (process.env.CLI_AI_AUTH_DISABLED === "1") {
    return "로컬 AI 인증 제어가 비활성화되어 있습니다.";
  }

  return validateRequestOrigin(request, options);
}

function validateRequestOrigin(
  request: Request,
  options: { mutation?: boolean } = {},
): string | null {
  let requestUrl: URL;

  try {
    requestUrl = new URL(request.url);
  } catch {
    return "요청 URL을 확인할 수 없습니다.";
  }

  const hostHeader = request.headers.get("host");

  if (!hostHeader) {
    return "Host 헤더가 필요합니다.";
  }

  const hostUrl = parseHostHeader(hostHeader, requestUrl.protocol);

  if (
    !hostUrl ||
    !isLoopbackHostname(hostUrl.hostname) ||
    !isLoopbackHostname(requestUrl.hostname)
  ) {
    return "AI 로그인 제어는 loopback 주소에서만 사용할 수 있습니다.";
  }

  if (request.headers.has("forwarded")) {
    return "프록시를 통한 AI 로그인 제어 요청은 허용되지 않습니다.";
  }

  const forwardedFor = request.headers.get("x-forwarded-for");

  if (
    forwardedFor &&
    forwardedFor
      .split(",")
      .some((value) => !isLoopbackHostname(value.trim()))
  ) {
    return "원격 프록시를 통한 AI 로그인 제어 요청은 허용되지 않습니다.";
  }

  const forwardedHost = request.headers.get("x-forwarded-host");

  if (forwardedHost) {
    const forwardedHostUrl = parseHostHeader(forwardedHost.trim(), requestUrl.protocol);

    if (
      !forwardedHostUrl ||
      !isLoopbackHostname(forwardedHostUrl.hostname) ||
      forwardedHostUrl.host.toLowerCase() !== hostUrl.host.toLowerCase()
    ) {
      return "원격 프록시 Host는 허용되지 않습니다.";
    }
  }

  const forwardedProto = request.headers.get("x-forwarded-proto");

  if (
    forwardedProto &&
    forwardedProto.trim().toLowerCase() !== requestUrl.protocol.slice(0, -1)
  ) {
    return "프록시 프로토콜이 일치하지 않습니다.";
  }

  const realIp = request.headers.get("x-real-ip");

  if (realIp && !isLoopbackHostname(realIp.trim())) {
    return "원격 AI 로그인 제어 요청은 허용되지 않습니다.";
  }

  const referer = request.headers.get("referer");

  if (referer) {
    try {
      const refererUrl = new URL(referer);

      if (
        !isLoopbackHostname(refererUrl.hostname) ||
        refererUrl.host.toLowerCase() !== hostUrl.host.toLowerCase()
      ) {
        return "교차 출처 AI 로그인 제어 요청은 허용되지 않습니다.";
      }
    } catch {
      return "Referer 헤더가 올바르지 않습니다.";
    }
  }

  const origin = request.headers.get("origin");

  if (options.mutation && (!origin || origin === "null")) {
    return "로그인/로그아웃 요청에는 same-origin Origin 헤더가 필요합니다.";
  }

  if (origin && origin !== "null") {
    try {
      const originUrl = new URL(origin);

      if (
        !isLoopbackHostname(originUrl.hostname) ||
        originUrl.host.toLowerCase() !== hostUrl.host.toLowerCase() ||
        originUrl.protocol !== requestUrl.protocol
      ) {
        return "교차 출처 AI 로그인 제어 요청은 허용되지 않습니다.";
      }
    } catch {
      return "Origin 헤더가 올바르지 않습니다.";
    }
  } else if (origin === "null") {
    return "불투명한 출처의 AI 요청은 허용되지 않습니다.";
  }

  const fetchSite = request.headers.get("sec-fetch-site");

  if (fetchSite && fetchSite !== "same-origin") {
    return "same-origin 브라우저 요청만 허용됩니다.";
  }

  if (!options.mutation) {
    return null;
  }

  if (
    request.headers.get(LOCAL_AUTH_HEADER) !== LOCAL_AUTH_HEADER_VALUE
  ) {
    return `${LOCAL_AUTH_HEADER}: ${LOCAL_AUTH_HEADER_VALUE} 헤더가 필요합니다.`;
  }

  return null;
}

export function parseAuthProviderBody(value: unknown): CliAiProvider | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;

  // Never accept credential-shaped fields. The API receives only a provider id;
  // the official CLI owns the browser flow and credential storage.
  if (Object.keys(record).some((key) => key !== "provider")) {
    return null;
  }

  return record.provider === "codex" || record.provider === "claude-code"
    ? record.provider
    : null;
}
