import { expect, test } from "@playwright/test";
import JSZip from "jszip";

// 켜져 있는 앱에 직접 요청을 보내, 다른 웹사이트가 시킨 요청은 막히고 앱 화면이 보낸 요청은 되는지 본다.
const routes = [
  ["GET", "/api/brand-library"],
  ["POST", "/api/brand-library"],
  ["DELETE", "/api/brand-library?id=none"],
  ["POST", "/api/export-pdf"],
  ["POST", "/api/export-pptx"],
  ["POST", "/api/extract-file"],
  ["POST", "/api/extract-source"],
  ["POST", "/api/parse-brand-pptx"],
  ["GET", "/api/ai-auth/status"],
  ["POST", "/api/ai-auth/login"],
  ["POST", "/api/ai-auth/logout"],
  ["POST", "/api/fact-check"],
  ["POST", "/api/generate-outline"],
  ["POST", "/api/generate-slides"],
  ["POST", "/api/regenerate-slide"],
] as const;

async function pptx(entries: Record<string, string | Buffer>) {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(entries)) zip.file(name, content);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

test.describe("SlideForge request checks", () => {
  test("requests sent by another website are refused on every API", async ({ request }) => {
    for (const [method, path] of routes) {
      for (const [name, value] of [["Origin", "http://evil.example"], ["Sec-Fetch-Site", "cross-site"]]) {
        const headers = { [name]: value, "Content-Type": "text/plain" };
        const response = await request.fetch(path, { method, headers, data: method === "GET" ? undefined : "{}" });
        expect(response.status(), `${method} ${path}`).toBe(403);
      }
    }
  });

  test("a file that unpacks to a huge size is refused and the server stays up", async ({ request, baseURL }) => {
    const headers = { Origin: new URL(baseURL!).origin };
    const send = (path: string, name: string, buffer: Buffer) =>
      request.post(path, { headers, multipart: { file: { name, mimeType: "application/octet-stream", buffer } } });
    const bomb = await pptx({ "ppt/theme/theme1.xml": Buffer.alloc(200 * 1024 * 1024, 97) });

    for (const path of ["/api/parse-brand-pptx", "/api/extract-file"]) {
      const response = await send(path, "bomb.pptx", path.endsWith("file") ? await pptx({ "ppt/slides/slide1.xml": Buffer.alloc(200 * 1024 * 1024, 97) }) : bomb);
      expect(response.status()).toBe(422);
      expect((await response.json()).error).toContain("지나치게 커지는");
    }

    const normal = await pptx({ "ppt/theme/theme1.xml": '<a:srgbClr val="1F4E79"/>', "ppt/slides/slide1.xml": "<p:sld><a:p><a:r><a:t>야간 개관 운영 계획</a:t></a:r></a:p></p:sld>" });
    expect((await (await send("/api/parse-brand-pptx", "양식.pptx", normal)).json()).parsed.dominantColors).toEqual(["1F4E79"]);
    expect((await (await send("/api/extract-file", "계획.pptx", normal)).json()).text).toContain("야간 개관 운영 계획");
  });

  test("addresses inside this PC or the office network are not opened", async ({ request, baseURL }) => {
    const { origin, port } = new URL(baseURL!);

    for (const url of [`http://localhost.:${port}/`, `http://[::ffff:127.0.0.1]:${port}/`, `http://127.0.0.1:${port}/`, "http://192.168.0.1/", "http://169.254.169.254/latest/meta-data/"]) {
      const response = await request.post("/api/extract-source", { headers: { Origin: origin }, data: { url } });
      expect(response.status(), url).toBe(502);
      expect((await response.json()).error, url).toContain("사내망 안의 주소");
    }
  });
});
