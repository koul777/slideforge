// 새로 고침, 저장, 불러오기 문항(개발용). run은 { ok, why }를 돌려준다.
import { png, slide } from "./lib/case-helpers.mjs";
import { mainPreview, pickSlide } from "./lib/ui.mjs";

const three = () => [
  slide(1, "title", "여름 휴가 신청 방법", { subtitle: "총무팀 안내" }),
  slide(2, "content", "신청은 2주 전까지 받는다", { subtitle: "겹치는 날짜는 부서장이 조정한다", bullets: ["7월 1일부터 신청한다", "한 부서에서 절반까지만 함께 쉰다", "바꿀 때는 사흘 전에 알린다"] }),
  slide(3, "summary", "이번 주에 날짜를 정한다", { subtitle: "신청 화면은 사내 게시판에 있다", bullets: ["날짜를 고른다", "대신 일할 사람을 정한다", "신청 단추를 누른다"] }),
];

async function upload(page, buttonName, files) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  await (await chooser).setFiles(files);
}

export const persistence = [
  { id: "P1", name: "제목을 고치다가 바로 새로 고침", async run({ start }) {
    const { page, stored } = await start({ slides: three() });
    await (await mainPreview(page)).getByRole("button", { name: "여름 휴가 신청 방법" }).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("여름 휴가는 7월에 신청한다");
    await page.waitForTimeout(700);
    await page.reload(); await page.waitForLoadState("networkidle");
    const got = (await stored()).slides[0].title;
    return { ok: got === "여름 휴가는 7월에 신청한다", why: got };
  } },
  { id: "P2", name: "출처 칸에 띄어쓰기와 두 줄을 입력", async run({ start }) {
    const { page, stored } = await start({ slides: three() });
    const box = page.getByPlaceholder(/파일명, 원문 섹션/);
    await box.fill(""); await box.click();
    await page.keyboard.type("업무 보고서 3쪽");
    await page.keyboard.press("Enter");
    await page.keyboard.type("회의록 5월 2일");
    await page.waitForTimeout(700);
    await page.reload(); await page.waitForLoadState("networkidle");
    const got = JSON.stringify((await stored()).slides[0].sourceRefs);
    return { ok: got === JSON.stringify(["업무 보고서 3쪽", "회의록 5월 2일"]), why: got };
  } },
  { id: "P3", name: "그림이 있는 자료에서 셋째 장을 보다가 새로 고침", async run({ start }) {
    const slides = three(); slides[0].imageData = png(320, 180, [200, 80, 40]);
    const { page, stored } = await start({ slides });
    await page.waitForTimeout(500);
    await pickSlide(page, 2);
    await page.waitForTimeout(300);
    await page.reload(); await page.waitForLoadState("networkidle"); await page.waitForTimeout(600);
    const index = (await stored()).selectedSlideIndex;
    const images = await page.locator("[data-slide-theme] img").count();
    return { ok: index === 2 && images > 0, why: `고른 장 ${index + 1}, 그림 ${images}개` };
  } },
  { id: "P4", name: "항목 14개 차트와 KPI 7개를 저장했다가 불러오기", async run({ start, tmp }) {
    const slides = three();
    slides[1] = slide(2, "chart", "부서마다 쓴 휴가 일수", { chart: { chartType: "bar", labels: Array.from({ length: 14 }, (_, i) => `부서 ${i + 1}`), values: Array.from({ length: 14 }, (_, i) => 10 + i) } });
    slides[2] = slide(3, "kpi", "일곱 가지 값", { kpiCards: Array.from({ length: 7 }, (_, i) => ({ value: `${i + 1}일`, label: `항목 ${i + 1}`, description: "설명" })) });
    const { page, stored } = await start({ slides });
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "프로젝트 저장", exact: true }).click();
    const file = `${tmp}/p4.json`; await (await download).saveAs(file);
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "새 PPT", exact: true }).click();
    await upload(page, "불러오기", file);
    await page.waitForTimeout(600);
    const got = (await stored()).slides;
    const ok = got[1]?.chart?.labels.length === 14 && got[1].chart.values[13] === 23 && got[2]?.kpiCards?.length === 7;
    return { ok, why: `차트 ${got[1]?.chart?.labels.length ?? 0}개, KPI ${got[2]?.kpiCards?.length ?? 0}개` };
  } },
  { id: "P5", name: "작업 중에 다른 프로젝트를 불러오다가 취소", async run({ start, tmp, fs }) {
    const { page, stored } = await start({ slides: three() });
    const file = `${tmp}/p5.json`;
    fs.writeFileSync(file, JSON.stringify({ app: "SlideForge", version: 1, savedAt: "", includeImages: false, data: { title: "다른 발표", slides: [slide(1, "title", "다른 발표 표지")] } }));
    let asked = false;
    page.on("dialog", (d) => { asked = true; d.dismiss(); });
    await upload(page, "불러오기", file);
    await page.waitForTimeout(600);
    const got = (await stored()).slides;
    return { ok: asked && got.length === 3, why: `${asked ? "물어봄" : "묻지 않음"}, ${got.length}장` };
  } },
  { id: "P6", name: "고친 자료가 있는데 다시 생성을 누르고 취소", async run({ start, app }) {
    app.answer({ raw: JSON.stringify({ designSystem: "", slides: [] }) });
    const { page, stored } = await start({ slides: three() });
    let asked = false;
    page.on("dialog", (d) => { asked = true; d.dismiss(); });
    await page.getByRole("button", { name: "슬라이드 다시 생성" }).click();
    await page.waitForTimeout(1500);
    const got = (await stored()).slides;
    return { ok: asked && got[0].title === "여름 휴가 신청 방법", why: `${asked ? "물어봄" : "묻지 않음"}, 첫 장 ${got[0]?.title}` };
  } },
  { id: "P7", name: "파일을 읽는 동안 원문 칸에 글을 더 적음", async run({ start, tmp, fs }) {
    const { page, stored } = await start({ currentStep: 2, content: "처음 적은 글이다." });
    await page.route("**/api/extract-file", async (route) => { await new Promise((r) => setTimeout(r, 900)); await route.continue(); });
    const file = `${tmp}/자료.txt`; fs.writeFileSync(file, "파일에서 읽은 내용으로 예산은 3억 원이며 9월에 집행한다.");
    await upload(page, "자료 파일 가져오기", file);
    await page.waitForTimeout(150);
    const box = page.locator("#presentation-content");
    const editable = await box.isEditable();
    if (editable) { await box.click(); await page.keyboard.press("ControlOrMeta+End"); await page.keyboard.type(" 읽는 동안 적은 글이다."); }
    await page.waitForTimeout(1600);
    const got = (await stored()).content;
    return { ok: got.includes("처음 적은 글이다.") && got.includes("파일에서 읽은 내용") && (!editable || got.includes("읽는 동안 적은 글이다.")), why: got.slice(0, 80) };
  } },
  { id: "P8", name: "파일 세 개 가운데 하나를 읽지 못함", async run({ start, tmp, fs }) {
    const { page, stored } = await start({ currentStep: 2, content: "" });
    fs.writeFileSync(`${tmp}/첫째.txt`, "첫째 자료에는 신청 건수 412건이 적혀 있다. 기준일은 6월 말이다.");
    fs.writeFileSync(`${tmp}/둘째.docx`, "문서가 아닌 글");
    fs.writeFileSync(`${tmp}/셋째.txt`, "셋째 자료에는 처리 기간 19일이 적혀 있다. 기준일은 6월 말이다.");
    await upload(page, "자료 파일 가져오기", [`${tmp}/첫째.txt`, `${tmp}/둘째.docx`, `${tmp}/셋째.txt`]);
    await page.waitForTimeout(1500);
    const got = (await stored()).content ?? "";
    const told = (await page.locator("body").innerText()).includes("둘째.docx");
    return { ok: got.includes("412건") && got.includes("19일") && told, why: `첫째 ${got.includes("412건")}, 셋째 ${got.includes("19일")}, 실패 파일 이름 ${told}` };
  } },
  { id: "P9", name: "다시 생성이 실패해도 있던 자료가 남음", async run({ start, app }) {
    app.answer({ raw: "", exit: 1, stderr: "ERROR: stream disconnected" });
    const { page, stored } = await start({ slides: three() });
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "슬라이드 다시 생성" }).click();
    await page.waitForTimeout(2500);
    const got = (await stored()).slides;
    return { ok: got.length === 3 && got[0].title === "여름 휴가 신청 방법", why: `${got.length}장` };
  } },
];
