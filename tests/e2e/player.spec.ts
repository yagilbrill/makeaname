import { expect, test } from "@playwright/test";
import { expectRtl, login } from "./helpers";

test.describe("player portal", () => {
  test("player home shows greeting, package and next session", async ({ page }) => {
    await login(page, "player01@makeaname.dev");
    await expect(page).toHaveURL(/\/player\/dashboard/);
    await expectRtl(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("עידו");
    await expect(page.getByTestId("package-card")).toContainText("החבילה שלי");
    await expect(page.getByTestId("package-card")).toContainText("אימונים התקיימו");
    await expect(page.getByTestId("next-session")).toBeVisible();
  });

  test("expired package explains why booking is blocked", async ({ page }) => {
    await login(page, "player06@makeaname.dev");
    await expect(page.getByTestId("package-card")).toContainText("פג תוקף");
    await expect(page.getByTestId("package-card")).toContainText("יש לחדש חבילה");
  });

  test("player profile preferences can be saved", async ({ page }) => {
    await login(page, "player04@makeaname.dev");
    await page.goto("/player/profile");
    await page.getByRole("button", { name: "שמירה" }).click();
    await expect(page.getByText("נשמר בהצלחה")).toBeVisible();
  });
});
