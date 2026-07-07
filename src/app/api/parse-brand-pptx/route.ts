import { NextResponse } from "next/server";

import { parseBrandFromPptxBuffer, parsedBrandToPreset } from "@/lib/pptx-brand-parser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 15 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: "PPTX 파일이 필요합니다." }, { status: 400 });
    }

    const fileName = file instanceof File ? file.name : "brand.pptx";

    if (!fileName.toLowerCase().endsWith(".pptx")) {
      return NextResponse.json({ error: ".pptx 파일만 지원합니다." }, { status: 400 });
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "파일 크기는 15MB 이하여야 합니다." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseBrandFromPptxBuffer(buffer, fileName);
    const preset = parsedBrandToPreset(parsed);

    return NextResponse.json({
      parsed,
      preset,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "PPTX 파싱 실패";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
