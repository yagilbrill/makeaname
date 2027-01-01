import { expect, test } from "@playwright/test";
import { expectRtl, login } from "./helpers";

test.describe("coach portal", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, "coach@makeaname.dev");
    await expect(page).toHaveURL(/\/coach\/dashboard/);
  });

  test("dashboard shows KPIs, today's schedule and the action center", async ({ page }) => {
    await expectRtl(page);
    await expect(page.getByRole("heading", { name: "סקירה כללית", level: 1 })).toBeVisible();
    for (const label of ["שחקנים פעילים", "אימונים היום", "אימונים השבוע", "הכנסות החודש", "תשלומים פתוחים", "חבילות שעומדות לפוג"]) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
    // Days without sessions show the next ones instead.
    await expect(page.getByRole("heading", { name: /האימונים שלי היום|האימונים הבאים/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "דורש טיפול" })).toBeVisible();
  });

  test("players list supports search, filters and table view", async ({ page }) => {
    await page.goto("/coach/players");
    await expect(page.getByTestId("player-cards").getByRole("listitem")).toHaveCount(16);

    await page.getByRole("searchbox").fill("עידו");
    await page.getByRole("searchbox").press("Enter");
    await expect(page.getByTestId("player-cards").getByRole("listitem")).toHaveCount(1);

    await page.goto("/coach/players?filter=open_payments&view=table");
    await expect(page.getByTestId("player-table")).toBeVisible();
    await expect(page.getByTestId("player-table").getByText("תומר חדד")).toBeVisible();
  });

  test("coach can rename the business (configurable branding)", async ({ page }) => {
    await page.goto("/coach/settings");
    const name = page.getByLabel("שם העסק / האפליקציה");
    await name.fill("MakeAName Academy");
    await page.getByRole("button", { name: "שמירה" }).first().click();
    await expect(page.getByText("נשמר בהצלחה").first()).toBeVisible();
    await expect(page.getByText("MakeAName Academy").first()).toBeVisible();
    await name.fill("MakeAName");
    await page.getByRole("button", { name: "שמירה" }).first().click();
    // The "saved" message from the first save is still showing, so wait for the name itself.
    await expect(page.locator("header").getByText("MakeAName", { exact: true })).toBeVisible();
    await page.reload();
    await expect(name).toHaveValue("MakeAName");
  });
});
