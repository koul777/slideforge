import fs from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

const savedProjectState = {
  currentStep: 3,
  aiProvider: "codex",
  inputMode: "direct-text",
  title: "저장 불러오기 회귀 테스트",
  purpose: "프로젝트 파일 저장과 복원 검증",
  tone: "business",
  slideCount: 5,
  content: "저장한 프로젝트는 새 PPT 이후에도 JSON 파일로 다시 불러올 수 있어야 합니다.",
  sourceUrl: "",
  theme: "corporate-navy",
  brandPresetId: null,
  font: "Pretendard",
  deckFormat: "presenter",
  visualStyle: "professional",
  generationMode: "guide",
  deckRenderMode: "editable",
  stylePrompt: "",
  outline: [],
  outlineApproved: true,
  slides: [
    {
      id: "e2e-saved-slide",
      slideNumber: 1,
      type: "content",
      title: "저장한 프로젝트는 다시 불러올 수 있어야 합니다",
      subtitle: "새 PPT로 초기화해도 저장 파일이 있으면 이전 작업을 복원합니다.",
      bullets: [
        "프로젝트 저장 버튼은 현재 제목과 슬라이드를 JSON으로 내려받습니다.",
        "새 PPT는 현재 작업을 비우고 첫 단계로 돌아갑니다.",
        "불러오기는 저장 JSON을 검증한 뒤 슬라이드와 설정을 복원합니다.",
      ],
      notes: "근거: e2e 저장/불러오기 회귀 테스트 fixture.",
      sourceRefs: ["e2e project save/load"],
    },
  ],
  selectedSlideIndex: 0,
};

const outlineReviewState = {
  ...savedProjectState,
  currentStep: 3,
  title: "아웃라인 편집 테스트",
  outlineApproved: false,
  slides: [],
  outline: [
    {
      slideNumber: 1,
      type: "title",
      title: "자료 기반 발표의 결론을 먼저 제시한다",
      summary: "표지는 발표 목적과 청중의 기대를 명확히 잡는다.",
    },
    {
      slideNumber: 2,
      type: "content",
      title: "현장의 병목은 도구보다 운영 방식에 있다",
      summary: "원문 근거, 실행 주체, 리스크를 함께 설명한다.",
    },
    {
      slideNumber: 3,
      type: "summary",
      title: "다음 액션은 검증과 파일럿으로 좁힌다",
      summary: "결론과 후속 실행을 한 장으로 정리한다.",
    },
  ],
};

async function seed(page: Page, state: object) {
  await page.addInitScript((value) => {
    if (!window.sessionStorage.getItem("slideforge-wizard-v3")) {
      window.sessionStorage.setItem("slideforge-wizard-v3", JSON.stringify({ state: value, version: 0 }));
    }
  }, state);
  await page.goto("/");
}

function savedSlides(page: Page) {
  return page.evaluate(() => JSON.parse(window.sessionStorage.getItem("slideforge-wizard-v3") ?? "{}").state.slides);
}

async function mockAuth(page: Page) {
  const ready = { installed: true, authenticated: true };
  await page.route("**/api/ai-auth/status", (route) => 
    route.fulfill({ json: { localOnly: true, providers: { codex: ready, "claude-code": ready } } }));
}

test.describe("SlideForge wizard", () => {
  test("Step 1 → 3 navigation and UI smoke", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "무엇을 발표하나요?" }),
    ).toBeVisible();
    await expect(page.getByAltText("SlideForge AI 프레젠테이션 제작 화면을 상징하는 대표 이미지")).toBeVisible();
    await expect(page.getByRole("button", { name: "새 PPT" })).toBeVisible();
    await expect(page.getByRole("button", { name: "프로젝트 저장" })).toBeVisible();
    await expect(page.getByRole("button", { name: "불러오기" })).toBeVisible();
    await expect(page.getByRole("button", { name: /편집형 PPT \(권장\)/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /AI 이미지 덱 \(이미지 API 필요\)/ })).toBeVisible();

    await page.getByLabel(/제목|주제/i).first().fill("Playwright E2E 테스트");

    await page.getByRole("button", { name: "다음 단계" }).click();
    await expect(
      page.getByRole("heading", { name: "내용과 이미지 지시를 적어 주세요" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "다음 단계" }).click();
    await expect(
      page.getByRole("heading", { name: "슬라이드를 편집하고 내보내세요" }),
    ).toBeVisible();
  });

  test("Brand library API responds", async ({ request }) => {
    const response = await request.get("/api/brand-library");

    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(Array.isArray(data.brands)).toBeTruthy();
  });

  test("design system preview applies a generation design lock", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel(/제목|주제/i).first().fill("디자인 시스템 선택 테스트");
    await page.getByRole("button", { name: "다음 단계" }).click();

    await expect(page.getByText("Design Systems")).toBeVisible();
    await page.locator("button").filter({ hasText: "제품 가치·기능·CTA 중심" }).click();

    await expect(page.locator("#global-design-prompt")).toHaveValue(/DESIGN SYSTEM LOCK/);
    await expect(page.locator("#global-design-prompt")).toHaveValue(/Product|CTA|blue|cyan/i);
  });

  test("multiple source files can be imported into guidance", async ({ page }, testInfo) => {
    const firstPath = testInfo.outputPath("source-a.txt");
    const secondPath = testInfo.outputPath("source-b.txt");
    await fs.writeFile(firstPath, "Source A evidence: adoption friction, owner, next action.");
    await fs.writeFile(secondPath, "Source B evidence: KPI definition, review cadence, risk.");

    await page.goto("/");
    await page.getByLabel(/제목|주제/i).first().fill("자료 업로드 테스트");
    await page.getByRole("button", { name: "다음 단계" }).click();

    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "자료 파일 가져오기" }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles([firstPath, secondPath]);

    await expect(page.getByText("2개 자료")).toBeVisible();
    await expect(page.locator("#presentation-content")).toHaveValue(/source-a\.txt/);
    await expect(page.locator("#presentation-content")).toHaveValue(/source-b\.txt/);
  });

  test("legacy localStorage autosave does not reopen old decks", async ({ page }) => {
    await page.addInitScript((state) => {
      window.localStorage.setItem("slideforge-wizard-v3", JSON.stringify({ state, version: 0 }));
    }, savedProjectState);

    await page.goto("/");
    await expect(page.getByLabel(/제목|주제/i).first()).toHaveValue("");
    await expect(page.getByText("저장한 프로젝트는 다시 불러올 수 있어야 합니다")).toHaveCount(0);
    await expect(
      page.evaluate(() => window.localStorage.getItem("slideforge-wizard-v3")),
    ).resolves.toBeNull();
  });

  test("outline items can be edited before slide generation", async ({ page }) => {
    await page.addInitScript((state) => {
      window.sessionStorage.setItem("slideforge-wizard-v3", JSON.stringify({ state, version: 0 }));
    }, outlineReviewState);

    await page.goto("/");
    await expect(page.getByText("아웃라인 검토")).toBeVisible();

    await page.getByLabel("아웃라인 2 타입").selectOption("chart");
    await page.getByLabel("아웃라인 2 제목").fill("수치 흐름이 우선순위를 보여준다");
    await page.getByLabel("아웃라인 2 요약").fill("차트형 슬라이드로 병목, 우선순위, 검증 필요 항목을 연결한다.");

    await expect(page.getByLabel("아웃라인 2 타입")).toHaveValue("chart");
    await expect(page.getByLabel("아웃라인 2 제목")).toHaveValue("수치 흐름이 우선순위를 보여준다");
    await expect(page.getByLabel("아웃라인 2 요약")).toHaveValue(
      "차트형 슬라이드로 병목, 우선순위, 검증 필요 항목을 연결한다.",
    );
  });

  test("invalid project files show a load error", async ({ page }, testInfo) => {
    const invalidPath = testInfo.outputPath("invalid.slideforge.json");
    await fs.writeFile(invalidPath, JSON.stringify([]));

    await page.goto("/");
    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "불러오기", exact: true }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(invalidPath);

    await expect(page.getByText("프로젝트 파일 형식이 올바르지 않습니다.")).toBeVisible();
  });

  test("project save, new PPT, and load restore the deck", async ({ page }) => {
    await page.addInitScript((state) => {
      window.sessionStorage.setItem("slideforge-wizard-v3", JSON.stringify({ state, version: 0 }));
    }, savedProjectState);

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "저장한 프로젝트는 다시 불러올 수 있어야 합니다" }),
    ).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "프로젝트 저장", exact: true }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();

    expect(download.suggestedFilename()).toContain("저장 불러오기 회귀 테스트");
    expect(downloadPath).toBeTruthy();

    const savedText = await fs.readFile(downloadPath!, "utf8");
    const savedProject = JSON.parse(savedText) as typeof savedProjectState & {
      app: string;
      data: typeof savedProjectState;
    };

    expect(savedProject.app).toBe("SlideForge");
    expect(savedProject.data.title).toBe(savedProjectState.title);
    expect(savedProject.data.slides).toHaveLength(1);
    expect(savedProject.data.deckRenderMode).toBe("editable");

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "새 PPT", exact: true }).click();
    await expect(page.getByLabel(/제목|주제/i).first()).toHaveValue("");

    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "불러오기", exact: true }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(downloadPath!);

    await expect(page.getByText("불러오기 완료 · 1장")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "저장한 프로젝트는 다시 불러올 수 있어야 합니다" }),
    ).toBeVisible();
  });

  test("text, KPI and chart values can be edited on the slide", async ({ page }) => {
    await seed(page, {
      ...savedProjectState,
      slides: [
        { ...savedProjectState.slides[0], id: "e2e-kpi", type: "kpi", title: "도서관 이용 현황", bullets: [], kpiCards: [{ value: "412명", label: "야간 이용자", description: "평일 기준" }] },
        { ...savedProjectState.slides[0], id: "e2e-chart", slideNumber: 2, type: "chart", title: "월별 대출", bullets: [], chart: { chartType: "bar", labels: ["4월", "5월"], values: [120, 90], unit: "권" } },
      ],
    });
    const slide = page.locator("[data-slide-theme]").last();

    await slide.getByRole("button", { name: "412명" }).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("1,024명");
    await page.keyboard.press("Enter");
    await expect(slide.getByRole("button", { name: "1,024명" })).toBeVisible();

    await slide.getByRole("button", { name: "야간 이용자" }).click();
    await page.keyboard.type(" 취소할 글");
    await page.waitForTimeout(500);
    await page.keyboard.press("Escape");
    await expect(slide.getByRole("button", { name: "야간 이용자", exact: true })).toBeVisible();

    await page.getByText("월별 대출").first().click();
    await slide.getByRole("button", { name: "120권" }).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("135.5");
    await page.keyboard.press("Enter");
    await slide.getByRole("button", { name: "90권" }).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("많음");
    await page.keyboard.press("Enter");
    await expect(slide.getByRole("button", { name: "90권" })).toBeVisible();

    const slides = await savedSlides(page);
    expect(slides[0].kpiCards).toEqual([{ value: "1,024명", label: "야간 이용자", description: "평일 기준" }]);
    expect(slides[1].chart.values).toEqual([135.5, 90]);
  });

  for (const viewport of [{ width: 1280, height: 720 }, { width: 800, height: 560 }]) {
    test(`a deck can be downloaded from a ${viewport.width}x${viewport.height} window`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await seed(page, savedProjectState);

      await page.getByRole("button", { name: "내보내기", exact: true }).first().click();
      await page.getByRole("checkbox", { name: /발표자 노트 포함/ }).click();
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "다운로드", exact: true }).click({ timeout: 5_000 });

      expect((await downloadPromise).suggestedFilename()).toMatch(/\.pptx$/);
    });
  }

  test("a cleared subtitle can be typed again", async ({ page }) => {
    await seed(page, { ...savedProjectState, slides: [{ ...savedProjectState.slides[0], subtitle: "처음 부제" }] });
    const slide = page.locator("[data-slide-theme]").last();

    await slide.getByRole("button", { name: "처음 부제" }).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Backspace");
    await page.waitForTimeout(600);
    await page.keyboard.type("다시 쓴 부제");
    await page.keyboard.press("Enter");

    await expect(slide.getByRole("button", { name: "다시 쓴 부제" })).toBeVisible();
  });

  test("typing survives a reload before the field loses focus", async ({ page }) => {
    await seed(page, savedProjectState);
    const slide = page.locator("[data-slide-theme]").last();

    await slide.getByRole("button", { name: savedProjectState.slides[0].title }).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("바로 새로 고쳐도 남는 제목");
    await page.reload();

    expect((await savedSlides(page))[0].title).toBe("바로 새로 고쳐도 남는 제목");
  });

  test("loading a file asks before replacing the current deck", async ({ page }, testInfo) => {
    const filePath = testInfo.outputPath("other.slideforge.json");
    await fs.writeFile(filePath, JSON.stringify({ app: "SlideForge", version: 1, data: { ...savedProjectState, title: "다른 발표" } }));
    await seed(page, savedProjectState);

    for (const accept of [false, true]) {
      const dialogPromise = page.waitForEvent("dialog");
      const fileChooserPromise = page.waitForEvent("filechooser");
      await page.getByRole("button", { name: "불러오기", exact: true }).click();
      await (await fileChooserPromise).setFiles(filePath);
      const dialog = await dialogPromise;
      await (accept ? dialog.accept() : dialog.dismiss());

      if (accept) {
        await expect(page.getByText("불러오기 완료 · 1장")).toBeVisible();
      } else {
        await expect(page.getByText("불러오기 완료 · 1장")).toHaveCount(0);
      }
    }
  });

  test("a truncated project file is explained in Korean", async ({ page }, testInfo) => {
    const filePath = testInfo.outputPath("cut.slideforge.json");
    await fs.writeFile(filePath, JSON.stringify({ app: "SlideForge", version: 1, data: savedProjectState }).slice(0, 300));
    await page.goto("/");
    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "불러오기", exact: true }).click();
    await (await fileChooserPromise).setFiles(filePath);

    await expect(page.getByText(/파일이 중간에 끊겼거나/)).toBeVisible();
  });

  test("the outline can be generated again, before and after the slides exist", async ({ page }) => {
    await mockAuth(page);
    let requests = 0;
    await page.route("**/api/generate-outline", (route) => {
      requests += 1;
      return route.fulfill({ json: { outline: [1, 2].map((n) => ({ slideNumber: n, type: "content", title: `새 구성 ${requests}-${n}`, summary: "요약" })) } });
    });
    await page.route("**/api/generate-slides", (route) =>
      route.fulfill({ json: { slides: [{ ...savedProjectState.slides[0], id: "made", title: "새로 만든 장" }] } }));
    await seed(page, outlineReviewState);

    await page.getByRole("button", { name: "아웃라인 다시 생성" }).last().click();
    await expect(page.getByLabel("아웃라인 1 제목")).toHaveValue("새 구성 1-1");
    await page.getByRole("button", { name: "아웃라인 승인 후 슬라이드 생성" }).click();
    await expect(page.getByRole("heading", { name: "새로 만든 장" })).toBeVisible();

    await page.getByRole("button", { name: "아웃라인 다시 생성" }).click();
    await expect(page.getByLabel("아웃라인 1 제목")).toHaveValue("새 구성 2-1");
    await expect(page.getByText("지금 슬라이드 1장은 그대로 남아 있습니다")).toBeVisible();
    expect((await savedSlides(page))[0].title).toBe("새로 만든 장");
  });

  test("numbers missing from the source are listed for the user to check", async ({ page }) => {
    await seed(page, {
      ...savedProjectState,
      title: "도서관 이용",
      content: "하루 평균 이용자는 412명이고 예산은 3억 원이다.",
      slides: [{ ...savedProjectState.slides[0], title: "하루 412명이 찾는 도서관", subtitle: "", bullets: ["예산 3억 원", "만족도 92.4%"], notes: "" }],
    });

    await expect(page.getByText(/원문에서 찾지 못한 숫자: 92\.4%\./)).toBeVisible();
  });
});
