import { NextResponse } from "next/server";

import { isBoundedString, isOneOf, isRecord, isSafeSlideInput } from "@/lib/ai-request-validation";
import { rejectForeignRequest } from "@/lib/local-auth-security";
import { generatePptxBuffer, getDefaultExportFileName, sanitizePptFileName } from "@/lib/pptx/generator";
import type { ExportPptxRequest } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isValidRequestBody(body: unknown): body is ExportPptxRequest {
  if (!isRecord(body)) {
    return false;
  }

  return (
    Array.isArray(body.slides) &&
    body.slides.length <= 100 &&
    body.slides.every(isSafeSlideInput) &&
    isOneOf(
      body.theme,
      [
        "modern-dark",
        "clean-white",
        "gradient-blue",
        "nature-green",
        "corporate-navy",
        "creative-coral",
      ] as const,
    ) &&
    isOneOf(body.font, ["Pretendard", "Noto Sans KR", "IBM Plex Sans KR"] as const) &&
    isBoundedString(body.title, 500, 1) &&
    (body.fileName === undefined || isBoundedString(body.fileName, 260)) &&
    (body.slideSize === undefined || isOneOf(body.slideSize, ["wide", "standard"] as const)) &&
    (body.includeNotes === undefined || typeof body.includeNotes === "boolean") &&
    (body.embedFonts === undefined || typeof body.embedFonts === "boolean") &&
    (body.deckRenderMode === undefined ||
      isOneOf(body.deckRenderMode, ["editable", "image-deck"] as const))
  );
}

export async function POST(request: Request) {
  const foreign = rejectForeignRequest(request);

  if (foreign) {
    return foreign;
  }

  let body: ExportPptxRequest;

  try {
    const json = await request.json();

    if (!isValidRequestBody(json)) {
      return NextResponse.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
    }

    body = json;
  } catch {
    return NextResponse.json({ error: "JSON 요청을 읽지 못했습니다." }, { status: 400 });
  }

  if (body.slides.length === 0) {
    return NextResponse.json(
      { error: "내보낼 슬라이드가 없습니다. 먼저 슬라이드를 생성해 주세요." },
      { status: 400 },
    );
  }

  try {
    const fileBuffer = await generatePptxBuffer(body);
    const fileName = sanitizePptFileName(body.fileName || getDefaultExportFileName(body.title));

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "PPT 생성 중 알 수 없는 오류가 발생했습니다.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
