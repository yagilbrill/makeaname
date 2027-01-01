import { expect, test } from "@playwright/test";
import { appAlert, login } from "./helpers";

/** Books, moves and cancels well outside the cancellation window, so the balance ends where it began. */
test("player books a time, the coach sees it, the player moves and cancels it", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await login(page, "player01@makeaname.dev");
  await page.getByTestId("book-session").click();
  await page.waitForURL(/\/player\/calendar/);
  const mine = page.getByTestId("my-sessions").locator("> li");
  const before = await mine.count();

  await page.getByTestId("slot-months").getByRole("button").last().click();
  await page.getByTestId("slot-days").getByRole("button").last().click();
  const firstTime = page.getByTestId("slot-times").getByRole("button").first();
  const time = (await firstTime.innerText()).trim();
  await firstTime.click();
  await expect(page.getByTestId("slot-confirm")).toContainText("יישארו לך");
  await page.getByRole("button", { name: "קביעת האימון" }).click();
  await expect(page.getByRole("status")).toContainText(time);
  await expect(mine).toHaveCount(before + 1);
  const booked = mine.last();
  const start = (await booked.locator("time").getAttribute("datetime"))!;
  // Booking reaches past the next month, not just the coming 30 days.
  expect(new Date(start).getTime()).toBeGreaterThan(Date.now() + 45 * 86_400_000);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(start));

  const coach = await (await browser.newContext({ locale: "he-IL" })).newPage();
  const origin = new URL(page.url()).origin;
  await coach.goto(origin);
  await login(coach, "coach@makeaname.dev");
  await coach.goto(`/coach/calendar?day=${day}`);
  await coach.getByTestId("week-grid").getByRole("link", { name: new RegExp(`^${time} עידו`) }).click();
  await expect(coach.getByTestId("calendar-panel")).toContainText("עידו");

  await booked.getByRole("link", { name: "שינוי מועד" }).click();
  await expect(page.getByText("מעבירים את האימון")).toBeVisible();
  await page.getByTestId("slot-months").getByRole("button").last().click();
  await page.getByTestId("slot-days").getByRole("button").last().click();
  await page.getByTestId("slot-times").getByRole("button").last().click();
  await page.getByRole("button", { name: "העברה לשעה הזאת" }).click();
  await expect(page.getByRole("status")).toContainText("האימון הועבר");
  await expect(mine).toHaveCount(before + 1);
  await expect(mine.last().locator("time")).not.toHaveAttribute("datetime", start);

  await mine.last().getByRole("button", { name: "ביטול אימון" }).click();
  await mine.last().getByRole("button", { name: "אישור ביטול" }).click();
  await expect(mine).toHaveCount(before);
});

test("time off blocks booking and overlapping hours are refused", async ({ page }) => {
  await login(page, "coach@makeaname.dev");
  await page.goto("/coach/calendar/hours");

  await page.locator("#start_time").fill("16:00");
  await page.locator("#end_time").fill("18:00");
  await page.getByRole("button", { name: "הוספת שעות" }).click();
  await expect(appAlert(page)).toContainText("חופפות");

  // A Sunday about three weeks ahead, inside the weekly hours.
  const date = new Date(Date.now() + 18 * 86_400_000);
  date.setUTCDate(date.getUTCDate() + ((7 - date.getUTCDay()) % 7));
  const day = date.toISOString().slice(0, 10);
  const free = () => page.locator(`[data-testid="week-grid"] a[href*="day=${day}&time="]`);
  await page.goto(`/coach/calendar?day=${day}`);
  const open = await free().count();
  expect(open).toBeGreaterThan(0);

  const title = `e2e ${Date.now()}`;
  await page.goto("/coach/calendar/hours");
  await page.locator("#from_date").fill(day);
  await page.locator("#title").fill(title);
  await page.getByRole("button", { name: "הוספה", exact: true }).click();
  const row = page.getByTestId("time-off").locator("> li", { hasText: title });
  await expect(row).toBeVisible();
  await page.goto(`/coach/calendar?day=${day}`);
  await expect(free()).toHaveCount(0);

  await page.goto("/coach/calendar/hours");
  await row.getByRole("button", { name: "הסרה" }).click();
  await expect(row).toHaveCount(0);
  await page.goto(`/coach/calendar?day=${day}`);
  await expect(free()).toHaveCount(open);
});

test("coach books for a player and cancels", async ({ page }) => {
  await login(page, "coach@makeaname.dev");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date(Date.now() + 7 * 86_400_000));
  await page.goto(`/coach/calendar?day=${today}`);
  await page.locator('[data-testid="week-grid"] a[href*="&book=1"]').last().click();
  const panel = page.getByTestId("calendar-panel");
  await expect(panel.locator("#time")).not.toHaveValue("");
  await panel.locator("#player_id").selectOption({ index: await panel.locator("#player_id option").evaluateAll((o) => o.findIndex((x) => !(x as HTMLOptionElement).disabled)) });
  await panel.locator("#plan").fill("בדיקת e2e");
  await panel.getByRole("button", { name: "קביעת אימון" }).click();
  await page.waitForURL(/session=/);
  await expect(panel.locator("#session-plan")).toHaveValue("בדיקת e2e");
  await panel.getByRole("button", { name: "ביטול אימון" }).click();
  await panel.getByRole("button", { name: "אישור ביטול" }).click();
  await expect(panel).toHaveCount(0);
});

test("a player cannot open the coach calendar", async ({ page }) => {
  await login(page, "player01@makeaname.dev");
  await page.goto("/coach/calendar/hours");
  await expect(page).toHaveURL(/\/player\/dashboard/);
});
