const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

function stripHtml(html: string) {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");

  const text = withoutScripts
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  return text;
}

function extractTitle(html: string) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);

  return match?.[1]?.replace(/\s+/g, " ").trim() || "";
}

export async function fetchWebPageText(url: string) {
  const parsed = new URL(url);

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("http/https URL만 지원합니다.");
  }

  if (BLOCKED_HOSTS.has(parsed.hostname)) {
    throw new Error("로컬 URL은 지원하지 않습니다.");
  }

  const response = await fetch(url, {
    headers: {
      "User-Agent": "SlideForge/1.0 (source extractor)",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`페이지를 가져오지 못했습니다 (${response.status})`);
  }

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    throw new Error("HTML 페이지만 지원합니다.");
  }

  const html = await response.text();
  const title = extractTitle(html);
  const text = stripHtml(html);

  if (text.length < 80) {
    throw new Error("추출된 본문이 너무 짧습니다.");
  }

  return {
    url,
    title,
    charCount: text.length,
    text: text.slice(0, 50000),
    preview: text.slice(0, 500) + (text.length > 500 ? "…" : ""),
  };
}
