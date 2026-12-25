// 새로 고침, 저장, 불러오기 문항(holdout). 마지막에 한 번만 쓴다.
import { png, slide } from "./lib/case-helpers.mjs";
import { mainPreview, pickSlide } from "./lib/ui.mjs";

const deck = () => [
  slide(1, "title", "사내 동호회 운영 안내", { subtitle: "인사팀" }),
  slide(2, "content", "동호회는 5명부터 만들 수 있다", { subtitle: "분기마다 활동 기록을 낸다", bullets: ["신청서에 다섯 명의 이름을 적는다", "분기마다 20만 원까지 지원한다", "활동 사진을 한 장 올린다"] }),
  slide(3, "comparison", "지원 방식이 바뀐다", { subtitle: "작년 vs 올해", bullets: ["영수증을 종이로 낸다", "석 달 뒤에 돈을 받는다", "사진으로 찍어 낸다", "다음 주에 돈을 받는다"] }),
];

async function upload(page, buttonName, files) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  await (await chooser).setFiles(files);
}

export const persistence = [
  { id: "HP1", name: "요점을 고치다가 바로 새로 고침", async run({ start }) {
    const { page, stored } = await start({ slides: deck(), selectedSlideIndex: 1 });
    await (await mainPreview(page)).getByRole("button", { name: "활동 사진을 한 장 올린다" }).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("활동 사진을 두 장 올린다");
    await page.waitForTimeout(700);
    await page.reload(); await page.waitForLoadState("networkidle");
    const got = (await stored()).slides[1].bullets[2];
    return { ok: got === "활동 사진을 두 장 올린다", why: got };
  } },
  { id: "HP2", name: "그림을 함께 저장하고 불러오기", async run({ start, tmp }) {
    const slides = deck(); slides[0].imageData = png(200, 300, [40, 120, 90]);
    const { page, stored } = await start({ slides });
    await page.waitForTimeout(500);
    await page.getByLabel("이미지 포함 저장").check();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "프로젝트 저장", exact: true }).click();
    const file = `${tmp}/hp2.json`; await (await download).saveAs(file);
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "새 PPT", exact: true }).click();
    await upload(page, "불러오기", file);
    await page.waitForTimeout(800);
    const got = (await stored()).slides;
    const images = await page.locator("[data-slide-theme] img").count();
    return { ok: got.length === 3 && got[2].subtitle === "작년 vs 올해" && got[2].bullets.length === 4 && images > 0, why: `${got.length}장, 그림 ${images}개` };
  } },
  { id: "HP3", name: "막대 하나짜리 차트와 숫자 여덟 개 카드를 저장했다가 불러오기", async run({ start, tmp }) {
    const slides = deck();
    slides[1] = slide(2, "chart", "올해 모인 동호회 수", { chart: { chartType: "bar", labels: ["2027년"], values: [17], unit: "개" } });
    slides[2] = slide(3, "kpi", "여덟 가지 값", { kpiCards: Array.from({ length: 8 }, (_, i) => ({ value: `${i + 1}명`, label: `모임 ${i + 1}`, description: "" })) });
    const { page, stored } = await start({ slides });
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "프로젝트 저장", exact: true }).click();
    const file = `${tmp}/hp3.json`; await (await download).saveAs(file);
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "새 PPT", exact: true }).click();
    await upload(page, "불러오기", file);
    await page.waitForTimeout(600);
    const got = (await stored()).slides;
    return { ok: got[1]?.chart?.values[0] === 17 && got[2]?.kpiCards?.length === 8, why: `차트 ${got[1]?.chart?.values?.join()}, KPI ${got[2]?.kpiCards?.length}개` };
  } },
  { id: "HP4", name: "깨진 JSON 파일을 불러와도 하던 작업이 남고 한국어로 알림", async run({ start, tmp, fs }) {
    const { page, stored } = await start({ slides: deck() });
    const file = `${tmp}/hp4.json`; fs.writeFileSync(file, "{ \"app\": \"SlideForge\", ");
    page.on("dialog", (d) => d.accept());
    await upload(page, "불러오기", file);
    await page.waitForTimeout(500);
    const header = await page.locator("header").innerText();
    const got = (await stored()).slides;
    return { ok: got.length === 3 && !/JSON|Unexpected|Expected/.test(header) && /(열지|읽지|올바르지|손상)/.test(header), why: header.replace(/\s+/g, " ").slice(0, 120) };
  } },
  { id: "HP5", name: "둘째 장을 고른 채 노트를 적고 새로 고침", async run({ start }) {
    const { page, stored } = await start({ slides: deck() });
    await pickSlide(page, 1);
    const box = page.getByPlaceholder(/발표자 노트를 입력하세요/);
    await box.fill("첫 줄 메모\n둘째 줄 메모");
    await page.reload(); await page.waitForLoadState("networkidle");
    const got = await stored();
    return { ok: got.slides[1].notes === "첫 줄 메모\n둘째 줄 메모" && got.selectedSlideIndex === 1, why: `${got.slides[1].notes} / ${got.selectedSlideIndex + 1}장` };
  } },
];
