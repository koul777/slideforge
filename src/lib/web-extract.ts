import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import zlib from "node:zlib";

const MAX_REDIRECTS = 5;
const MAX_PAGE_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 15_000;

/** 이 PC 자신, 사내망, 클라우드 내부 정보처럼 바깥에 공개되지 않은 주소. 어떤 경우에도 열지 않는다. */
const closedAddresses = new BlockList();

for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  closedAddresses.addSubnet(network, prefix, "ipv4");
}

/** IPv6는 공개용으로 나눠 주는 2000::/3만 연다. 그 안에서 IPv4를 감싸 옮기는 두 구간은 뺀다. */
const openIpv6 = new BlockList();
openIpv6.addSubnet("2000::", 3, "ipv6");
closedAddresses.addSubnet("2001::", 32, "ipv6");
closedAddresses.addSubnet("2002::", 16, "ipv6");

/** IPv6 안에 IPv4를 넣은 주소(::ffff:127.0.0.1, 64:ff9b::7f00:1 등)는 속의 IPv4로 판단한다. */
function embeddedIpv4(address: string) {
  const dotted = address.match(/^(?:::ffff:|::|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  if (dotted) return dotted;

  const hex = address.match(/^(?:::ffff:|::|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (!hex) return null;
  const [high, low] = [parseInt(hex[1], 16), parseInt(hex[2], 16)];
  return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
}

export function isPublicAddress(rawAddress: string) {
  const address = rawAddress.replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  const ipv4 = isIP(address) === 4 ? address : embeddedIpv4(address);

  if (ipv4) return isIP(ipv4) === 4 && !closedAddresses.check(ipv4, "ipv4");
  return isIP(address) === 6 && openIpv6.check(address, "ipv6") && !closedAddresses.check(address, "ipv6");
}

const closedAddressError = () =>
  new Error("이 PC나 사내망 안의 주소는 열지 않습니다. 필요한 내용을 복사해 원문 칸에 붙여 넣어 주세요.");

interface PageResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

/** 이름을 확인한 바로 그 주소로 연결한다. 확인과 연결 사이에 주소가 바뀌는 것을 막기 위해서다. */
function requestPage(url: URL, signal: AbortSignal): Promise<PageResponse> {
  return new Promise((resolve, reject) => {
    const hostname = url.hostname.replace(/^\[|\]$/g, "");

    if (isIP(hostname) && !isPublicAddress(hostname)) {
      reject(closedAddressError());
      return;
    }

    const request = (url.protocol === "https:" ? https : http).request(
      url,
      {
        signal,
        agent: false,
        headers: {
          "User-Agent": "SlideForge/1.0 (source extractor)",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Encoding": "gzip, deflate, br",
        },
        lookup: (name, options, callback) => {
          dns.lookup(name, { ...options, all: true }, (error, addresses) => {
            if (error) {
              callback(error, "", 0);
            } else if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
              callback(closedAddressError(), "", 0);
            } else if (options.all) {
              callback(null, addresses);
            } else {
              callback(null, addresses[0].address, addresses[0].family);
            }
          });
        },
      },
      (response) => {
        const encoding = response.headers["content-encoding"]?.toLowerCase();
        const decoder =
          encoding === "gzip" || encoding === "x-gzip" ? zlib.createGunzip()
            : encoding === "br" ? zlib.createBrotliDecompress()
              : encoding === "deflate" ? zlib.createInflate()
                : null;
        const stream = decoder ? response.pipe(decoder) : response;
        const chunks: Buffer[] = [];
        let size = 0;

        response.on("error", reject);
        stream.on("error", reject);
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_PAGE_BYTES) {
            request.destroy();
            reject(new Error("페이지가 너무 커서 읽지 않았습니다. 필요한 부분만 복사해 넣어 주세요."));
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", () =>
          resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks) }),
        );
      },
    );

    request.on("error", reject);
    request.end();
  });
}

/** 응답 머리글이나 meta에 적힌 글자 방식으로 읽는다. 옛 국내 누리집에는 EUC-KR이 남아 있다. */
export function decodeHtml(body: Buffer, contentType: string) {
  const declared =
    contentType.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1] ??
    body.subarray(0, 4096).toString("latin1").match(/<meta[^>]+charset\s*=\s*["']?([\w-]+)/i)?.[1] ??
    "utf-8";

  try {
    return new TextDecoder(declared).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

const htmlEntities: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeHtmlEntities(text: string) {
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(nbsp|amp|lt|gt|quot|apos));/gi, (match, hex, decimal, name) => {
    if (name) return htmlEntities[String(name).toLowerCase()] ?? match;
    const code = hex ? parseInt(hex, 16) : parseInt(decimal, 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

/** 주석과 화면에 보이지 않는 묶음을 뺀다. 닫히지 않은 태그가 많아도 페이지를 한 번만 훑도록 차례로 찾는다. */
function dropHiddenParts(html: string) {
  const opening = /<!--|<(script|style|noscript|template|svg)\b/gi;
  const neverClosed = new Set<string>();
  let shown = "";
  let at = 0;

  for (let open = opening.exec(html); open; open = opening.exec(html)) {
    const name = open[1]?.toLowerCase() ?? "";

    if (neverClosed.has(name)) {
      continue;
    }

    const closing = name ? new RegExp(`</${name}\\s*>`, "gi") : /-->/g;
    closing.lastIndex = opening.lastIndex;

    if (!closing.exec(html)) {
      neverClosed.add(name);
      continue;
    }

    shown += `${html.slice(at, open.index)} `;
    at = closing.lastIndex;
    opening.lastIndex = at;
  }

  return shown + html.slice(at);
}

function dropTags(html: string) {
  // 마지막 ">" 뒤에는 태그가 없다. 거기까지만 봐야 닫히지 않은 "<"마다 끝까지 훑지 않는다.
  const end = html.lastIndexOf(">") + 1;
  return html.slice(0, end).replace(/<[^>]+>/g, " ") + html.slice(end);
}

/** 문단, 목록, 표의 행은 줄로 나누고 표의 칸은 "|"로 나눈다. 숫자와 항목 이름이 섞이지 않게 하기 위해서다. */
export function htmlToText(html: string) {
  const text = dropHiddenParts(html)
    .replace(/\s+/g, " ")
    .replace(/<\/t[dh]\s*>\s*(?=<t[dh]\b)/gi, " | ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|h[1-6]|table|ul|ol|section|article|header|footer|blockquote)\s*>/gi, "\n\n")
    .replace(/<\/(?:li|tr|div|dt|dd|figcaption|caption)\s*>/gi, "\n");

  return decodeHtmlEntities(dropTags(text))
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractTitle(html: string) {
  const open = html.search(/<title\b/i);
  const start = open < 0 ? 0 : html.indexOf(">", open) + 1;
  const title = start > 0 ? html.slice(start) : "";

  return decodeHtmlEntities(title.slice(0, Math.max(0, title.search(/<\/title>/i)))).replace(/\s+/g, " ").trim();
}

async function requestFollowingRedirects(url: URL, signal: AbortSignal) {
  let current = url;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!["http:", "https:"].includes(current.protocol)) {
      throw new Error("http/https URL만 지원합니다.");
    }

    if (/^(?:.+\.)?localhost\.?$/i.test(current.hostname)) {
      throw closedAddressError();
    }

    const response = await requestPage(current, signal);
    const location = response.headers.location;

    if (![301, 302, 303, 307, 308].includes(response.status) || !location) {
      return response;
    }

    current = new URL(location, current);
  }

  throw new Error("페이지가 다른 주소로 계속 넘어가 열지 못했습니다.");
}

export async function fetchWebPageText(url: string) {
  let response: PageResponse;

  try {
    response = await requestFollowingRedirects(new URL(url), AbortSignal.timeout(TIMEOUT_MS));
  } catch (error) {
    if (error instanceof Error && /[가-힣]/.test(error.message)) {
      throw error;
    }

    const code = (error as NodeJS.ErrnoException)?.code ?? "";
    const name = error instanceof Error ? error.name : "";

    throw new Error(
      name === "AbortError" || name === "TimeoutError" || code === "ETIMEDOUT"
        ? "페이지가 15초 안에 응답하지 않았습니다."
        : code === "ENOTFOUND" || code === "EAI_AGAIN"
          ? "주소를 찾지 못했습니다. 철자를 확인해 주세요."
          : "페이지에 연결하지 못했습니다. 주소와 인터넷 연결을 확인해 주세요.",
    );
  }

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`페이지를 가져오지 못했습니다 (${response.status})`);
  }

  const contentType = response.headers["content-type"] || "";

  if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    throw new Error("HTML 페이지만 지원합니다.");
  }

  const html = decodeHtml(response.body, contentType);
  const title = extractTitle(html);
  const text = htmlToText(html);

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
