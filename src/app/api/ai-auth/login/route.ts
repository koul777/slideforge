import { NextResponse } from "next/server";

import { publicCliAiError, startCliBrowserLogin } from "@/lib/cli-ai";
import {
  parseAuthProviderBody,
  validateLocalAuthRequest,
} from "@/lib/local-auth-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};

export async function POST(request: Request) {
  const rejection = validateLocalAuthRequest(request, { mutation: true });

  if (rejection) {
    return NextResponse.json(
      { error: rejection },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  let provider;

  try {
    provider = parseAuthProviderBody(await request.json());
  } catch {
    provider = null;
  }

  if (!provider) {
    return NextResponse.json(
      { error: "provider만 포함한 JSON 요청이 필요합니다." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    await startCliBrowserLogin(provider);

    return NextResponse.json(
      {
        ok: true,
        provider,
        detail:
          "공식 CLI 브라우저 로그인을 시작했습니다. 앱은 계정, 비밀번호, 토큰 또는 인증 코드를 수집하지 않습니다.",
      },
      { status: 202, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    const publicError = publicCliAiError(error);

    return NextResponse.json(
      { error: publicError.error, code: publicError.code },
      { status: publicError.status, headers: NO_STORE_HEADERS },
    );
  }
}
