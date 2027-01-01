import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("coach reads analytics and downloads a spreadsheet", async ({ page }) => {
  await login(page, "coach@makeaname.dev");
  await page.goto("/coach/analytics");
  await expect(page.getByTestId("totals")).toContainText("₪");
  await expect(page.getByTestId("activity").getByText("עידו לוי")).toBeVisible();
  await page.getByRole("link", { name: "12 חודשים" }).click();
  await expect(page).toHaveURL(/months=12/);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "הורדת תשלומים" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^payments-.*\.csv$/);
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv.startsWith("\uFEFFתאריך,")).toBe(true);
  expect(csv.trim().split("\r\n").length).toBeGreaterThan(5);
});

test("coach moves between month and week", async ({ page }) => {
  await login(page, "coach@makeaname.dev");
  await page.goto("/coach/calendar?view=month&day=2026-12-15");
  const grid = page.getByTestId("month-grid");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("דצמבר 2026");
  await expect(grid.locator('a[href*="session="]').first()).toBeVisible();
  await page.getByRole("link", { name: "החודש הבא" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ינואר 2027");
  await grid.locator('a[href="/coach/calendar?day=2027-01-05"]').click();
  await expect(page.getByTestId("week-grid")).toBeVisible();
});

test("a player gets neither the analytics nor the download", async ({ page }) => {
  await login(page, "player01@makeaname.dev");
  await page.goto("/coach/analytics");
  await expect(page).toHaveURL(/\/player\/dashboard/);
  const response = await page.request.get("/coach/analytics/export?type=payments");
  expect(response.headers()["content-type"]).not.toContain("text/csv");
});
