import { expect, test } from "@playwright/test";

test.describe("SlideForge wizard", () => {
  test("Step 1 → 3 navigation and UI smoke", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "무엇을 발표하나요?" }),
    ).toBeVisible();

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
});
