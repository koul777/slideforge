import { getTextModel } from "@/lib/openai-models";

export interface ExtractedSlideText {
  title: string;
  subtitle?: string;
  bullets: string[];
}

const EXTRACT_SCHEMA = {
  name: "slide_text_extraction",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      title: { type: "string" },
      subtitle: { type: "string" },
      bullets: {
        type: "array",
        items: { type: "string" },
      },
    },
    required: ["title", "subtitle", "bullets"],
  },
} as const;

function parseResponseText(data: {
  output_text?: string;
  output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
}) {
  return (
    data.output_text?.trim() ||
    (data.output ?? [])
      .flatMap((item) => item.content ?? [])
      .filter((part) => part.type === "output_text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("\n")
      .trim()
  );
}

/** ChatGPT가 이미지에 렌더한 텍스트를 Vision으로 읽어 슬라이드 필드로 반환 */
export async function extractSlideTextFromImage(
  apiKey: string,
  imageDataUrl: string,
): Promise<ExtractedSlideText | null> {
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: getTextModel(),
        instructions:
          "You extract visible text from presentation slide images. Return JSON only. Copy Korean text exactly as shown. headline = largest title text, subtitle = secondary line under title, bullets = body bullet/list lines (without bullet symbols). If a field is missing in the image use empty string or empty array.",
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: "Read all visible text from this presentation slide image. Extract the main headline, subtitle (if any), and bullet/body lines.",
              },
              {
                type: "input_image",
                image_url: imageDataUrl,
                detail: "high",
              },
            ],
          },
        ],
        temperature: 0,
        max_output_tokens: 800,
        text: {
          format: {
            type: "json_schema",
            ...EXTRACT_SCHEMA,
          },
        },
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      console.error("Slide text extraction failed:", await response.text());
      return null;
    }

    const data = (await response.json()) as Parameters<typeof parseResponseText>[0];
    const rawText = parseResponseText(data);

    if (!rawText) {
      return null;
    }

    const parsed = JSON.parse(rawText) as ExtractedSlideText;

    return {
      title: parsed.title?.trim() || "",
      subtitle: parsed.subtitle?.trim() || undefined,
      bullets: Array.isArray(parsed.bullets)
        ? parsed.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 14)
        : [],
    };
  } catch (error) {
    console.error("Slide text extraction error:", error);
    return null;
  }
}
