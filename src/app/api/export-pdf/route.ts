import { NextResponse } from "next/server";

import { generatePdfBuffer, getDefaultPdfFileName } from "@/lib/pdf/generator";
import { sanitizePptFileName } from "@/lib/pptx/generator";
import type { ExportPptxRequest, GeneratedSlide } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isValidSlide(slide: unknown): slide is GeneratedSlide {
  if (!slide || typeof slide !== "object") {
    return false;
  }

  const candidate = slide as Record<string, unknown>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.slideNumber === "number" &&
    typeof candidate.type === "string" &&
    typeof candidate.title === "string" &&
    Array.isArray(candidate.bullets) &&
    candidate.bullets.every((bullet) => typeof bullet === "string") &&
    typeof candidate.notes === "string"
  );
}

function isValidRequestBody(body: unknown): body is ExportPptxRequest {
  if (!body || typeof body !== "object") {
    return false;
  }

  const candidate = body as Record<string, unknown>;

  return (
    Array.isArray(candidate.slides) &&
    candidate.slides.every(isValidSlide) &&
    typeof candidate.theme === "string" &&
    typeof candidate.font === "string" &&
    typeof candidate.title === "string"
  );
}

export async function POST(request: Request) {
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
    return NextResponse.json({ error: "보낼 슬라이드가 없습니다." }, { status: 400 });
  }

  try {
    const buffer = await generatePdfBuffer(body);
    const fileName = sanitizePptFileName(body.fileName || getDefaultPdfFileName(body.title)).replace(
      /\.pptx$/i,
      ".pdf",
    );

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "PDF 생성 실패";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
