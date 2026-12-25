import { NextResponse } from "next/server";
import { YoutubeTranscript } from "youtube-transcript";

import { rejectForeignRequest } from "@/lib/local-auth-security";
import { extractYouTubeVideoId } from "@/lib/youtube";
import { fetchWebPageText } from "@/lib/web-extract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ExtractSourceRequest {
  url: string;
}

export async function POST(request: Request) {
  const foreign = rejectForeignRequest(request);

  if (foreign) {
    return foreign;
  }

  let body: ExtractSourceRequest;

  try {
    body = (await request.json()) as ExtractSourceRequest;
  } catch {
    return NextResponse.json({ error: "JSON 요청을 읽지 못했습니다." }, { status: 400 });
  }

  const url = body.url?.trim();

  if (!url) {
    return NextResponse.json({ error: "URL이 필요합니다." }, { status: 400 });
  }

  try {
    // eslint-disable-next-line no-new
    new URL(url);
  } catch {
    return NextResponse.json({ error: "올바른 URL 형식이 아닙니다." }, { status: 400 });
  }

  const videoId = extractYouTubeVideoId(url);

  if (videoId) {
    try {
      let segments = await YoutubeTranscript.fetchTranscript(videoId, { lang: "ko" });

      if (segments.length === 0) {
        segments = await YoutubeTranscript.fetchTranscript(videoId, { lang: "en" });
      }

      if (segments.length === 0) {
        segments = await YoutubeTranscript.fetchTranscript(videoId);
      }

      const text = segments.map((segment) => segment.text).join(" ").replace(/\s+/g, " ").trim();

      if (!text) {
        return NextResponse.json(
          { error: "자막을 가져오지 못했습니다. 자막이 없는 영상일 수 있습니다." },
          { status: 422 },
        );
      }

      return NextResponse.json({
        sourceType: "youtube",
        videoId,
        url,
        charCount: text.length,
        text,
        preview: text.slice(0, 500) + (text.length > 500 ? "…" : ""),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "YouTube 추출 실패";

      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  try {
    const page = await fetchWebPageText(url);

    return NextResponse.json({
      sourceType: "web",
      ...page,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "URL 추출 실패";

    return NextResponse.json({ error: message }, { status: 502 });
  }
}
