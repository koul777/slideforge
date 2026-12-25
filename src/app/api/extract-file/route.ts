import { NextResponse } from "next/server";

import { extractSourceFileText } from "@/lib/office-text-extract";
import { rejectForeignRequest } from "@/lib/local-auth-security";
import { UploadedFileError } from "@/lib/safe-zip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 25 * 1024 * 1024;

export async function POST(request: Request) {
  const foreign = rejectForeignRequest(request);

  if (foreign) {
    return foreign;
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
    const message = error instanceof UploadedFileError ? error.message : "파일을 읽는 중 오류가 났습니다. 다른 형식으로 저장해 다시 올려 주세요.";

    if (!(error instanceof UploadedFileError)) {
      console.error("파일 추출 오류", error);
    }

    return NextResponse.json({ error: message }, { status: 422 });
  }
}
