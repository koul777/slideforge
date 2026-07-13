export interface ExtractedSlideText {
  title: string;
  subtitle?: string;
  bullets: string[];
}

export async function extractTextFromSlideImage(
  imageData: string,
): Promise<ExtractedSlideText> {
  const response = await fetch("/api/extract-slide-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageData }),
  });

  const data = (await response.json()) as {
    extracted?: ExtractedSlideText;
    error?: string;
  };

  if (!response.ok || !data.extracted) {
    throw new Error(data.error || "이미지 텍스트 추출에 실패했습니다.");
  }

  return data.extracted;
}
