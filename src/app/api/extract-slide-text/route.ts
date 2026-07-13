import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Compatibility response for legacy image-deck project files. */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "외부 비전 API를 사용하지 않는 공개 버전에서는 이미지 텍스트 추출을 지원하지 않습니다.",
    },
    { status: 410 },
  );
}
