import { expect, test, type Browser } from "@playwright/test";
import { login } from "./helpers";

async function playerPage(browser: Browser, baseURL: string, email: string) {
  const page = await (await browser.newContext({ locale: "he-IL", baseURL })).newPage();
  await login(page, email);
  return page;
}

// A real 1x1 PNG.
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("a file shared with one player opens for them only", async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  const title = `e2e ${Date.now()}`;
  await login(page, "coach@makeaname.dev");
  await page.goto("/coach/content/new");
  await page.locator("#title").fill(title);
  await page.getByText("קובץ", { exact: true }).first().click();
  await page.locator("#file").setInputFiles({ name: "drill.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("הועלה")).toBeVisible();
  await page.locator("#visibility").selectOption("selected");
  await page.getByLabel("עידו לוי").check();
  await page.getByRole("button", { name: "שמירה" }).click();
  await page.waitForURL(/\/coach\/content$/);
  const row = page.getByTestId("content-list").locator("li", { hasText: title });
  await expect(row).toContainText("שחקנים נבחרים");

  const player = await playerPage(browser, baseURL!, "player01@makeaname.dev");
  await player.goto("/player/dashboard");
  await expect(player.getByText(`המאמן שיתף איתך: ${title}`)).toBeVisible();
  await player.goto("/player/content");
  await player.getByTestId("library").getByRole("link", { name: title }).click();
  const image = player.getByRole("img", { name: title });
  await expect.poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBe(1);
  const address = new URL(player.url()).pathname;
  await player.getByRole("button", { name: "סיימתי" }).click();
  await expect(player.getByRole("button", { name: "סיימתי" })).toHaveCount(0);

  const other = await playerPage(browser, baseURL!, "player04@makeaname.dev");
  expect((await other.goto(address))?.status()).toBe(404);
  await other.goto("/player/content");
  await expect(other.getByText(title)).toHaveCount(0);

  await page.reload();
  await expect(row).toContainText("1 מתוך 1 סיימו");
  await row.getByRole("link", { name: title }).click();
  await page.getByText("מחיקת התוכן").click();
  await page.getByRole("button", { name: "למחוק לצמיתות" }).click();
  await page.waitForURL(/\/coach\/content$/);
  await expect(row).toHaveCount(0);
  // The message about it goes too, so the player is not sent to a missing page.
  await player.goto("/player/dashboard");
  await expect(player.getByText(title)).toHaveCount(0);
  expect((await player.goto(address))?.status()).toBe(404);
});

test("program changes reach the player but private notes never do", async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  await login(page, "coach@makeaname.dev");
  await page.goto("/coach/programs");
  await page.getByTestId("programs").getByRole("link", { name: "עידו לוי" }).click();
  await page.waitForURL(/tab=program/);
  const programUrl = page.url();
  const progress = page.locator("#progress");
  const original = await progress.inputValue();
  const changed = original === "37" ? "38" : "37";
  const saveProgress = async (value: string) => {
    await page.goto(programUrl);
    await progress.fill(value);
    await page.getByRole("button", { name: "שמירת התוכנית" }).click();
    await expect(page.getByText("נשמר").first()).toBeVisible();
  };
  await page.locator('a[href^="/coach/sessions/"]').first().click();
  await page.waitForURL(/\/coach\/sessions\//);
  const summaryUrl = page.url();
  const notes = page.locator("#private_notes");
  const originalNotes = await notes.inputValue();
  const secret = `סוד e2e ${Date.now()}`;
  const saveNotes = async (value: string) => {
    await page.goto(summaryUrl);
    await notes.fill(value);
    await page.getByRole("button", { name: "שמירת הסיכום" }).click();
    await expect(page.getByText("נשמר").first()).toBeVisible();
  };

  try {
    await saveNotes(secret);
    await saveProgress(changed);
    const player = await playerPage(browser, baseURL!, "player01@makeaname.dev");
    await player.goto("/player/program");
    await expect(player.getByText(`${changed}%`)).toBeVisible();
    await expect(player.getByTestId("summaries").locator("details").first()).toBeVisible();
    // The whole response, not just what is visible.
    expect(await player.content()).not.toContain(secret);
  } finally {
    await saveNotes(originalNotes);
    await saveProgress(original);
  }
});

test("a player cannot open the coach's training screens", async ({ page }) => {
  await login(page, "player01@makeaname.dev");
  for (const path of ["/coach/programs", "/coach/content", "/coach/content/new"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/player\/dashboard/);
  }
});
