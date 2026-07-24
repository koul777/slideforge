import { NextResponse } from "next/server";

import { extractSourceFileText } from "@/lib/office-text-extract";
import { validateLocalAuthRequest } from "@/lib/local-auth-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 25 * 1024 * 1024;

export async function POST(request: Request) {
  const localOnlyRejection = validateLocalAuthRequest(request);

  if (localOnlyRejection) {
    return NextResponse.json({ error: localOnlyRejection }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "업로드 파일이 필요합니다." }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "파일이 너무 큽니다. 25MB 이하 파일만 지원합니다." }, { status: 413 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const extracted = await extractSourceFileText(buffer, file.name, file.type);

    return NextResponse.json({
      sourceType: "file",
      fileName: file.name,
      ...extracted,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "파일 추출 실패";

    return NextResponse.json({ error: message }, { status: 422 });
  }
}
