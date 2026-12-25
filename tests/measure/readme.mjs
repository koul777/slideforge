// README에 적은 기능을 화면에서 하나씩 눌러 확인하고, README 그림을 다시 찍는다.
// 자료는 지어낸 것이고 모델 응답은 가짜 CLI가 돌려준다. 쓰는 법: . tests/measure/env.sh; node tests/measure/readme.mjs [포트]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { createCanvas, loadImage } from "@napi-rs/canvas";
import JSZip from "jszip";

import { startApp } from "./lib/server.mjs";
import { launch, mainPreview, open, pickSlide } from "./lib/ui.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const images = path.join(root, "docs/images");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "slideforge-readme-"));
fs.mkdirSync(images, { recursive: true });

const source = `마을 도서관은 2026년 9월부터 11월까지 석 달 동안 평일 밤 9시까지 문을 여는 시범 운영을 했다.
야간 이용자는 9월 320명, 10월 410명, 11월 520명으로 모두 1,250명이다. 이용자의 62%는 직장인이었다.
반납 지연은 한 달 평균 48건에서 31건으로 줄었다. 운영비는 석 달 동안 1,800만 원이 들었다.
내년에는 야간 개관을 이어 가되 금요일은 오후 6시에 닫는 안을 1월에 검토한다.`;

// 생성 API가 모델에게 요구하는 형식(generate-slides/route.ts의 RESPONSE_SCHEMA)과 같은 칸을 쓴다.
const fill = (slide) => ({ subtitle: "", bullets: [], notes: "", sourceRefs: ["야간 개관 시범 운영 메모"], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [], ...slide });
const answer = {
  designSystem: "",
  slides: [
    fill({ type: "title", title: "밤 9시까지 연 석 달, 이용자가 매달 늘었다", subtitle: "마을 도서관 야간 개관 시범 운영 결과", notes: "시범 운영 기간과 방식을 먼저 말한다." }),
    fill({ type: "kpi", title: "석 달 동안 1,250명이 밤에 도서관을 찾았다", subtitle: "2026년 9월부터 11월까지", notes: "세 숫자의 출처는 운영 메모다.", kpiCards: [{ value: "1,250명", label: "야간 이용자", description: "석 달 합계" }, { value: "62%", label: "직장인 비율", description: "야간 이용자 가운데" }, { value: "31건", label: "한 달 평균 반납 지연", description: "시범 운영 전 48건" }] }),
    fill({ type: "chart", title: "야간 이용자는 9월 320명에서 11월 520명으로 늘었다", subtitle: "월별 야간 이용자(명)", notes: "달마다 약 100명씩 늘었다.", chartType: "bar", chartLabels: ["9월", "10월", "11월"], chartValues: [320, 410, 520] }),
    fill({ type: "content", title: "직장인이 퇴근 뒤에 책을 빌리고 돌려준다", bullets: ["이용자: 야간 이용자의 62%가 직장인이다", "반납: 한 달 평균 지연이 48건에서 31건으로 줄었다", "만족도: 이용자 89.4%가 계속 열기를 바란다", "운영비: 석 달 동안 1,800만 원이 들었다"], notes: "만족도 숫자는 원문에 없으므로 확인해야 한다." }),
    fill({ type: "comparison", title: "금요일만 일찍 닫는 안을 검토한다", subtitle: "시범 운영 vs 내년 안", bullets: ["평일 모두 밤 9시까지", "금요일 이용 현황을 따로 본다", "월요일부터 목요일까지 밤 9시", "금요일은 오후 6시에 닫는다"], notes: "" }),
    fill({ type: "summary", title: "야간 개관을 이어 가고 금요일 시간을 정한다", bullets: ["야간 개관을 내년에도 이어 간다", "금요일 폐관 시각을 1월에 정한다", "반납 지연은 달마다 확인한다"], notes: "" }),
  ],
};

let failed = 0;
async function step(name, run) {
  try {
    await run();
    console.log(`됨    ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`안 됨 ${name}: ${String(error.message ?? error).split("\n")[0]}`);
  }
}

async function type(page, target, text) {
  await target.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}

/** 그림을 정한 너비로 줄여 JPG로 적는다. */
async function save(name, file, width) {
  const image = await loadImage(file);
  const canvas = createCanvas(width, Math.round((image.height * width) / image.width));
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const jpg = canvas.toBuffer("image/jpeg", 86);
  fs.writeFileSync(path.join(images, name), jpg);
  console.log(`그림  docs/images/${name} ${canvas.width}x${canvas.height} ${Math.round(jpg.length / 1024)}KB`);
}

const app = await startApp({ root, port: Number(process.argv[2] ?? 4287) });
const browser = await launch();
try {
  app.answer({ raw: JSON.stringify({ ...answer, slides: answer.slides.map((slide, i) => ({ slideNumber: i + 1, ...slide })) }) });
  const { page, stored } = await open(browser, app.base, null, { width: 1440, height: 1000 });
  page.on("dialog", (dialog) => dialog.accept());
  const next = page.getByRole("button", { name: "다음 단계" });

  await step("Codex와 Claude Code 가운데 고르고 로그인 상태를 본다", async () => {
    await page.getByText("로그인됨").first().waitFor();
    await page.getByRole("button", { name: /^Claude Code/ }).click();
    assert.equal((await stored()).aiProvider, "claude-code");
    await page.getByRole("button", { name: /^Codex/ }).click();
    assert.equal((await stored()).aiProvider, "codex");
  });

  await step("주제와 원문을 넣는다", async () => {
    await page.locator("#presentation-title").fill("마을 도서관 야간 개관 시범 운영 결과");
    await page.locator("#presentation-purpose").fill("운영위원회 보고. 내년에도 이어 갈지 정한다.");
    await page.getByRole("button", { name: /직접 텍스트 입력/ }).first().click();
    await page.locator("#step1-source-text").fill(source);
    await page.getByRole("button", { name: "6", exact: true }).click();
    await page.getByRole("button", { name: /빠른 생성/ }).first().click();
    const state = await stored();
    assert.deepEqual([state.inputMode, state.slideCount, state.generationMode], ["direct-text", 6, "quick"]);
  });
  await next.click();

  await step("자료 파일 여러 개를 한 번에 가져온다", async () => {
    const book = new JSZip();
    book.file("xl/workbook.xml", '<workbook><sheets><sheet name="좌석" sheetId="1" r:id="rId1"/></sheets></workbook>');
    book.file("xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');
    book.file("xl/worksheets/sheet1.xml", '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>열람실</t></is></c><c r="C1"><v>180</v></c></row></sheetData></worksheet>');
    await page.locator('input[type="file"][multiple]').setInputFiles([
      { name: "메모.txt", mimeType: "text/plain", buffer: Buffer.from("금요일 저녁 이용자는 다른 요일보다 적었다.") },
      { name: "좌석.xlsx", mimeType: "application/octet-stream", buffer: await book.generateAsync({ type: "nodebuffer" }) },
    ]);
    await page.getByText("2개 자료").waitFor();
    assert.match((await stored()).content, /열람실 \| \| 180/);
  });

  await step("이 PC나 사내망 주소를 넣으면 이유를 알린다(공개 주소 읽기는 security.test.mjs)", async () => {
    await page.locator("#source-url").fill(app.base);
    await page.getByRole("button", { name: "본문 가져오기" }).click();
    await page.getByText("사내망 안의 주소").waitFor();
  });

  await step("디자인 시스템, 테마, 서체, 디자인 지시를 고른다", async () => {
    await page.locator("#font-select").selectOption("Noto Sans KR");
    await page.locator("#font-select").selectOption("Pretendard");
    await page.locator("#global-design-prompt").fill("흰 바탕에 큰 제목");
    const state = await stored();
    assert.deepEqual([state.font, state.stylePrompt], ["Pretendard", "흰 바탕에 큰 제목"]);
  });

  await step("회사 PPTX에서 색과 글꼴을 읽어 브랜드로 쓰고 지운다", async () => {
    const zip = new JSZip();
    zip.file("ppt/theme/theme1.xml", '<a:theme><a:srgbClr val="1F4E79"/><a:latin typeface="Noto Sans KR"/></a:theme>');
    await page.locator('input[type="file"][accept^=".pptx"]').setInputFiles({ name: "우리 양식.pptx", mimeType: "application/octet-stream", buffer: await zip.generateAsync({ type: "nodebuffer" }) });
    await page.getByText("추출 완료: 색상 #1F4E79").waitFor();
    await page.getByRole("button", { name: "삭제", exact: true }).click();
    await page.getByText("우리 양식").waitFor({ state: "detached" });
  });

  await step("원문으로 슬라이드를 만든다", async () => {
    await next.click();
    await page.getByRole("button", { name: "슬라이드 생성" }).first().click();
    await page.getByText("드래그로 순서 변경").waitFor({ timeout: 20_000 });
    assert.equal((await stored()).slides.length, 6);
  });

  await step("원문에 없는 숫자를 장 번호와 함께 알린다", async () => {
    await page.getByText(/89\.4%/).first().waitFor();
    const notice = await page.locator("body").innerText();
    assert.match(notice, /4장[^\n]*원문/);
  });

  await step("KPI 값을 눌러 고친다", async () => {
    await pickSlide(page, 1);
    const slide = await mainPreview(page);
    await type(page, slide.getByRole("button", { name: "31건" }), "30건");
    assert.equal((await stored()).slides[1].kpiCards[2].value, "30건");
    await type(page, slide.getByRole("button", { name: "30건" }), "31건");
  });

  await step("차트 값과 이름을 눌러 고친다", async () => {
    await pickSlide(page, 2);
    const slide = await mainPreview(page);
    await type(page, slide.getByRole("button", { name: "520", exact: true }), "525");
    assert.deepEqual((await stored()).slides[2].chart.values, [320, 410, 525]);
    await type(page, slide.getByRole("button", { name: "525", exact: true }), "520");
    await type(page, slide.getByRole("button", { name: "11월", exact: true }), "11월 말");
    assert.equal((await stored()).slides[2].chart.labels[2], "11월 말");
    await type(page, slide.getByRole("button", { name: "11월 말" }), "11월");
  });

  await step("제목, 요점, 발표자 노트, 출처를 고친다", async () => {
    await pickSlide(page, 3);
    const slide = await mainPreview(page);
    await type(page, slide.getByRole("button", { name: /직장인이 퇴근 뒤에/ }), "직장인이 퇴근길에 책을 빌리고 돌려준다");
    await page.getByPlaceholder(/발표자 노트를 입력/).fill("만족도는 설문 원본을 찾아 확인한다.");
    await page.getByLabel("출처").fill("운영 메모 2쪽");
    const saved = (await stored()).slides[3];
    assert.deepEqual([saved.title, saved.notes, saved.sourceRefs], ["직장인이 퇴근길에 책을 빌리고 돌려준다", "만족도는 설문 원본을 찾아 확인한다.", ["운영 메모 2쪽"]]);
  });

  await step("슬라이드를 더하고, 복제하고, 끌어서 옮기고, 지운다", async () => {
    await page.getByRole("button", { name: "슬라이드 추가" }).click();
    assert.equal((await stored()).slides.length, 7);
    await page.getByRole("button", { name: /슬라이드 복제/ }).click();
    assert.equal((await stored()).slides.length, 8);
    await page.locator('button[title="슬라이드 삭제"]').nth(5).click();
    await page.locator('button[title="슬라이드 삭제"]').nth(4).click();
    const before = (await stored()).slides.map((slide) => slide.id);
    assert.equal(before.length, 6);
    const handle = page.locator('button[title="드래그하여 순서 변경"]');
    const drag = async (from, to) => {
      await handle.nth(from).scrollIntoViewIfNeeded();
      const a = await handle.nth(from).boundingBox();
      await page.mouse.move(a.x + 10, a.y + 10);
      await page.mouse.down();
      const b = await handle.nth(to).boundingBox();
      await page.mouse.move(b.x + 10, b.y + 10 + Math.sign(to - from) * 30, { steps: 12 });
      await page.mouse.up();
      await page.waitForTimeout(400);
    };
    await drag(0, 1);
    const after = (await stored()).slides.map((slide) => slide.id);
    assert.notDeepEqual(after, before);
    await drag(1, 0);
    assert.deepEqual((await stored()).slides.map((slide) => slide.id), before);
  });

  const project = path.join(work, "작업.slideforge.json");
  await step("프로젝트를 저장하고, 새로 시작한 뒤 다시 불러온다", async () => {
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "프로젝트 저장" }).click()]);
    assert.match(file.suggestedFilename(), /\.slideforge\.json$/);
    await file.saveAs(project);
    await page.getByRole("button", { name: "새 PPT" }).click();
    await page.waitForTimeout(300);
    assert.equal((await stored()).slides.length, 0);
    await page.locator('input[type="file"][accept=".json,application/json"]').first().setInputFiles(project);
    await page.getByText("드래그로 순서 변경").waitFor();
    assert.equal((await stored()).slides.length, 6);
  });

  const download = async (format, size, name, notes = true) => {
    await page.getByRole("button", { name: "내보내기", exact: true }).first().click();
    await page.locator("#export-file-name").fill(name);
    await page.locator("#export-format").selectOption(format);
    await page.locator("#export-slide-size").selectOption(size);
    const box = page.getByRole("checkbox", { name: /발표자 노트 포함/ });
    if ((await box.isChecked()) !== notes) await box.click();
    const [file] = await Promise.all([page.waitForEvent("download", { timeout: 30_000 }), page.getByRole("button", { name: "다운로드", exact: true }).click()]);
    const target = path.join(work, `${name}.${format}`);
    assert.ok(decodeURIComponent(file.suggestedFilename()).endsWith(`.${format}`));
    await file.saveAs(target);
    const close = page.getByRole("button", { name: "취소" });
    if (await close.isVisible()) await close.click();
    return target;
  };
  await step("PPTX로 내려받는다(표준 4:3, 노트 포함). 차트는 PowerPoint 차트로 들어간다", async () => {
    const zip = await JSZip.loadAsync(fs.readFileSync(await download("pptx", "standard", "결과")));
    const names = Object.keys(zip.files);
    assert.equal(names.filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name)).length, 6);
    assert.ok(names.some((name) => /^ppt\/charts\/chart\d+\.xml$/.test(name)), "차트 파일이 없음");
    assert.match(await zip.file("ppt/notesSlides/notesSlide4.xml").async("string"), /설문 원본을 찾아/);
  });
  let pdf;
  await step("PDF로 내려받는다(와이드 16:9, 노트 제외)", async () => {
    pdf = await download("pdf", "wide", "결과", false);
    assert.equal(fs.readFileSync(pdf).subarray(0, 4).toString(), "%PDF");
  });

  // 그림 1: 차트 값을 고치는 편집 화면
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.waitForTimeout(600);
  await pickSlide(page, 2);
  await page.getByText("다운로드했습니다.").waitFor({ state: "detached" });
  const chart = await mainPreview(page);
  await chart.getByRole("button", { name: "520", exact: true }).click();
  await chart.evaluate((node) => window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 330 }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(work, "editor.png") });
  await save("editor.jpg", path.join(work, "editor.png"), 1600);
  await page.keyboard.press("Escape");

  // 그림 2: 원문에 없는 숫자 알림
  const check = page.getByText("프로 품질 체크", { exact: true }).locator("xpath=ancestor::div[contains(@class,'border-hairline')][1]");
  await check.screenshot({ path: path.join(work, "check.png") });
  await save("check.jpg", path.join(work, "check.png"), 1270);

  // 그림 3: 내려받은 PDF
  if (pdf) {
    spawnSync(process.execPath, [path.join(root, "tests/measure/render-pdf.mjs"), pdf, path.join(work, "pages"), "0.75"], { stdio: "inherit" });
    const pages = fs.readdirSync(path.join(work, "pages")).sort().map((name) => path.join(work, "pages", name));
    spawnSync(process.execPath, [path.join(root, "tests/measure/sheet.mjs"), path.join(work, "result.png"), "3", ...pages], { stdio: "inherit" });
    await save("result.jpg", path.join(work, "result.png"), 1600);
  }
} finally {
  await browser.close();
  await app.stop();
  fs.rmSync(work, { recursive: true, force: true });
}
console.log(failed ? `실패 ${failed}건` : "모두 됨");
process.exitCode = failed ? 1 : 0;
