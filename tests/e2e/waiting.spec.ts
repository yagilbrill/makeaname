import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("a player joins the waiting list, the coach sees it and can book for them", async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  await login(page, "player05@makeaname.dev");
  await page.goto("/player/calendar");
  const waiting = page.getByTestId("waiting");
  await waiting.locator("summary").click();
  await waiting.getByLabel("יום שלישי").check();
  await waiting.getByRole("button", { name: "כניסה לרשימת ההמתנה" }).click();
  const leave = waiting.getByRole("button", { name: "יציאה מרשימת ההמתנה" });
  await expect(leave).toBeVisible();

  const coach = await (await browser.newContext({ locale: "he-IL", baseURL })).newPage();
  await login(coach, "coach@makeaname.dev");
  await coach.goto("/coach/waiting-list");
  const rows = coach.getByTestId("waiting-list").locator("li");
  const row = rows.filter({ hasText: "אורי ביטון" });
  await expect(row).toContainText("יום שלישי");
  const free = row.locator('a[href*="book=1"]');
  if (await free.count()) {
    await free.first().click();
    await expect(coach.locator("#player_id")).not.toHaveValue("");
    await expect(coach.locator("#time")).not.toHaveValue("");
  }

  await leave.click();
  await expect(leave).toHaveCount(0);
  await coach.goto("/coach/waiting-list");
  await expect(rows.first()).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("a player cannot open the coach's waiting list", async ({ page }) => {
  await login(page, "player05@makeaname.dev");
  await page.goto("/coach/waiting-list");
  await expect(page).toHaveURL(/\/player\/dashboard/);
});
