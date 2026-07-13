import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The public build intentionally has no paid image-API integration. This
 * compatibility endpoint never reads API keys or makes an external request.
 */
export async function POST() {
  return NextResponse.json(
    {
      slides: [],
      skipped: true,
      reason: "editable_subscription_only",
      error:
        "이미지 API 생성은 지원하지 않습니다. Codex 또는 Claude Code 구독으로 편집형 슬라이드를 생성해 주세요.",
    },
    { status: 410 },
  );
}
