import { expect, test } from "@playwright/test";

test.describe("SlideForge wizard", () => {
  test("Step 1 → 4 navigation and UI smoke", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "SlideForge" })).toBeVisible();

    await page.getByLabel(/제목|주제/i).first().fill("Playwright E2E 테스트");

    await page.getByRole("button", { name: /콘텐츠 설정으로/ }).click();
    await expect(page.getByText(/비주얼 스타일/)).toBeVisible();

    await page.getByRole("button", { name: /디자인 선택으로/ }).click();
    await expect(page.getByRole("heading", { name: "테마 선택" })).toBeVisible();

    await page.getByRole("button", { name: /편집 화면으로/ }).click();
    await expect(page.getByRole("heading", { name: "생성 결과", exact: true })).toBeVisible();
  });

  test("Brand library API responds", async ({ request }) => {
    const response = await request.get("/api/brand-library");

    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(Array.isArray(data.brands)).toBeTruthy();
  });
});
