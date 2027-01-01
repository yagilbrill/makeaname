import { expect, test } from "@playwright/test";
import { appAlert, expectRtl, login } from "./helpers";

test.describe("authentication", () => {
  test("login page is Hebrew RTL by default and can switch to English", async ({ page }) => {
    await page.goto("/auth/login");
    await expectRtl(page);
    await expect(page.getByRole("heading", { name: "התחברות" })).toBeVisible();

    await page.getByTestId("language-switcher").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

    await page.getByTestId("language-switcher").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });

  test("unauthenticated users are redirected to login", async ({ page }) => {
    await page.goto("/coach/dashboard");
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test("wrong password shows an error", async ({ page }) => {
    await login(page, "coach@makeaname.dev", "wrong-password", { expectFailure: true });
    await expect(appAlert(page)).toContainText("האימייל או הסיסמה שגויים");
  });

  test("invalid invitation link is rejected", async ({ page }) => {
    await page.goto("/auth/activate?token=not-a-real-token");
    await expect(appAlert(page)).toBeVisible();
  });

  test("a player cannot open the coach portal", async ({ page }) => {
    await login(page, "player01@makeaname.dev");
    await expect(page).toHaveURL(/\/player\/dashboard/);
    await page.goto("/coach/players");
    await expect(page).toHaveURL(/\/player\/dashboard/);
  });
});
