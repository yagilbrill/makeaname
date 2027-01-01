import { expect, test } from "@playwright/test";
import { appAlert, login } from "./helpers";

/** One player's life cycle. Archived at the end so the demo list is left as it was. */
test("coach adds, invites, sells to and archives a player", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const id = Date.now();
  const email = `e2e-${id}@example.com`;
  await login(page, "coach@makeaname.dev");

  await page.goto("/coach/players/new");
  await page.getByLabel("שם פרטי").fill("בדיקה");
  await page.getByLabel("שם משפחה").fill(String(id));
  await page.locator("#phone").fill("not a phone");
  await page.locator("#email").fill(email);
  await page.getByRole("button", { name: "הוספת שחקן" }).click();
  await expect(appAlert(page)).toContainText("טלפון");
  await expect(page.locator("#email")).toHaveValue(email); // typed values survive an error
  await page.locator("#phone").fill("050-0000000");
  await page.getByRole("button", { name: "הוספת שחקן" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(String(id));
  const playerUrl = new URL(page.url()).pathname;

  // A replaced invitation link stops working; the new one opens.
  await page.getByRole("button", { name: "יצירת קישור הזמנה" }).click();
  const link = page.getByTestId("invite-link");
  await expect(link).toHaveValue(/token=/);
  const first = await link.inputValue();
  await page.getByRole("button", { name: "יצירת קישור חדש" }).click();
  await expect(link).not.toHaveValue(first);
  const second = await link.inputValue();
  const guest = await (await browser.newContext({ locale: "he-IL" })).newPage();
  const activate = (url: string) => `${new URL(page.url()).origin}/auth/activate${new URL(url).search}`;
  await guest.goto(activate(first));
  await expect(appAlert(guest)).toBeVisible();
  await guest.goto(activate(second));
  await expect(guest.locator("#email")).toHaveValue(email);

  // Unpaid package: nothing usable until the payment is confirmed.
  await page.goto(`${playerUrl}?tab=packages`);
  await page.locator("form:has(#template_id) button[type=submit]").click();
  await expect(page.getByText("ממתין לתשלום").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 }).locator("..")).toContainText("נותרו 0 אימונים");
  await page.goto(`${playerUrl}?tab=payments`);
  await page.getByRole("button", { name: "אישור תשלום" }).click();
  await expect(page.getByText("שולם").first()).toBeVisible();

  // Adjusting the balance changes the count by exactly that much.
  await page.goto(`${playerUrl}?tab=packages`);
  const summary = page.getByRole("heading", { level: 1 }).locator("..");
  const before = Number((await summary.innerText()).match(/נותרו (\d+)/)![1]);
  expect(before).toBeGreaterThan(0);
  await page.getByText("שינוי החבילה").click();
  const adjust = page.locator('form:has(input[value="adjust"])');
  await adjust.getByLabel("שינוי במספר האימונים").fill("2");
  await adjust.getByLabel("סיבה").fill("בדיקה");
  await adjust.getByRole("button").click();
  await expect(summary).toContainText(`נותרו ${before + 2} אימונים`);

  await page.goto(`${playerUrl}/edit`);
  await page.locator("#status").selectOption("archived");
  await page.getByRole("button", { name: "שמירה" }).click();
  await page.waitForURL((url) => url.pathname === playerUrl);
  await page.goto(`/coach/players?q=${id}`);
  await expect(page.getByText("לא נמצאו")).toBeVisible();
});

test("a player cannot open player management", async ({ page }) => {
  await login(page, "player01@makeaname.dev");
  for (const path of ["/coach/players/new", "/coach/packages", "/coach/payments"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/player\/dashboard/);
  }
});
