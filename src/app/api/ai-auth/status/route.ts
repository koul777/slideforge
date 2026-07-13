import { NextResponse } from "next/server";

import { getAllCliAuthStatuses } from "@/lib/cli-ai";
import { validateLocalAuthRequest } from "@/lib/local-auth-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};

export async function GET(request: Request) {
  const rejection = validateLocalAuthRequest(request);

  if (rejection) {
    return NextResponse.json(
      { error: rejection },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const providers = await getAllCliAuthStatuses();

  return NextResponse.json(
    { localOnly: true, providers },
    { headers: NO_STORE_HEADERS },
  );
}
