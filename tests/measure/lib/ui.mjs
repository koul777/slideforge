// 헤드리스 브라우저로 화면을 재는 도구
import { chromium } from "playwright-core";

export const STORE_KEY = "slideforge-wizard-v3";

export async function launch() {
  return chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
}

export function stateOf({ slides = [], ...rest }) {
  return {
    currentStep: 3, aiProvider: "codex", inputMode: "direct-text", title: "측정용 발표", purpose: "직원 설명회", tone: "business", slideCount: Math.max(2, slides.length), content: "측정용 원문이다.", sourceUrl: "",
    theme: "clean-white", brandPresetId: null, font: "Pretendard", deckFormat: "presenter", visualStyle: "professional", generationMode: "quick", deckRenderMode: "editable", stylePrompt: "",
    outline: [], outlineApproved: false, slides, selectedSlideIndex: 0, ...rest,
  };
}

/** 저장소에 상태를 넣고 연다. 새로 고침 때 다시 덮어쓰지 않도록 첫 방문에만 넣는다. */
export async function open(browser, base, state, { width = 1440, height = 900 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, locale: "ko-KR" });
  const page = await context.newPage();
  await page.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem("measure-seeded")) {
      sessionStorage.setItem("measure-seeded", "1");
      if (value) sessionStorage.setItem(key, JSON.stringify({ state: value, version: 0 }));
    }
  }, [STORE_KEY, state]);
  await page.goto(base);
  await page.waitForLoadState("networkidle");
  return { context, page, stored: () => page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? "{}").state, STORE_KEY) };
}

/** 가장 큰 미리보기(편집하는 화면)의 순번 */
export async function mainPreview(page) {
  const all = page.locator("[data-slide-theme]");
  const widths = await all.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().width));
  return all.nth(widths.indexOf(Math.max(...widths)));
}

export async function pickSlide(page, index) {
  await page.evaluate(([key, i]) => { void key; window.__pick = i; }, [STORE_KEY, index]);
  const previews = page.locator("[data-slide-theme]");
  const boxes = await previews.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().width));
  const big = boxes.indexOf(Math.max(...boxes));
  const small = boxes.map((_, i) => i).filter((i) => i !== big);
  await previews.nth(small[index]).evaluate((n) => (n.closest("button,[role=button]") ?? n).click());
  await page.waitForTimeout(60);
}

/** 글자가 잘리거나 다른 글자와 겹치는 곳 */
export async function screenProblems(preview) {
  return preview.evaluate((root) => {
    const problems = [];
    const short = (t) => (t.length > 18 ? `${t.slice(0, 18)}…` : t);
    const frame = root.getBoundingClientRect();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const items = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent.trim();
      if (!text) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
      if (!rects.length) { problems.push(`안 보임: ${short(text)}`); continue; }
      const box = { l: Math.min(...rects.map((r) => r.left)), r: Math.max(...rects.map((r) => r.right)), t: Math.min(...rects.map((r) => r.top)), b: Math.max(...rects.map((r) => r.bottom)) };
      const style = getComputedStyle(node.parentElement);
      // 줄 상자 위아래 여백을 빼고 글자 높이만 본다
      const size = parseFloat(style.fontSize);
      const slack = Math.max(0, (rects[0].height - size) / 2);
      const ink = { l: box.l, r: box.r, t: box.t + slack, b: box.b - slack };
      let clip = { l: frame.left, r: frame.right, t: frame.top, b: frame.bottom };
      let hidden = false;
      for (let el = node.parentElement; el && root.contains(el); el = el.parentElement) {
        const s = getComputedStyle(el);
        if (s.overflow !== "visible" || s.overflowX !== "visible") {
          const r = el.getBoundingClientRect();
          clip = { l: Math.max(clip.l, r.left), r: Math.min(clip.r, r.right), t: Math.max(clip.t, r.top), b: Math.min(clip.b, r.bottom) };
        }
        if (s.webkitLineClamp && s.webkitLineClamp !== "none" && el.scrollHeight > el.clientHeight + 2) hidden = true;
        if (s.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) hidden = true;
      }
      if (hidden || ink.l < clip.l - 1.5 || ink.r > clip.r + 1.5 || ink.t < clip.t - 1.5 || ink.b > clip.b + 1.5) problems.push(`잘림: ${short(text)}`);
      items.push({ text, ink, size, big: size > 100 });
    }
    for (let i = 0; i < items.length; i += 1) for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i]; const b = items[j];
      if (a.big || b.big) continue; // 구분 장의 큰 배경 숫자는 장식이다
      const dx = Math.min(a.ink.r, b.ink.r) - Math.max(a.ink.l, b.ink.l);
      const dy = Math.min(a.ink.b, b.ink.b) - Math.max(a.ink.t, b.ink.t);
      if (dx > 2 && dy > 2) problems.push(`겹침: ${short(a.text)} / ${short(b.text)}`);
    }
    const small = items.filter((i) => i.size / frame.width * 960 < 8.5 && !/^(SlideForge|\d\d|[가-힣A-Za-z ]{1,20})$/.test(i.text)).map((i) => `${(i.size / frame.width * 960).toFixed(1)}pt: ${short(i.text)}`);
    return { problems, small, text: items.map((i) => i.text).join("\n") };
  });
}
