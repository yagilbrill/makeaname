import { expect, type Page } from "@playwright/test";

/** Signs in through the real login form. Waits until the portal loads unless a failure is expected. */
export async function login(page: Page, email: string, password = "demo1234", { expectFailure = false } = {}) {
  await page.goto("/auth/login");
  await page.getByLabel(/אימייל|Email/).fill(email);
  await page.getByLabel(/^סיסמה$|^Password$/).fill(password);
  await page.getByRole("button", { name: /^התחברות$|^Sign in$/ }).click();
  if (!expectFailure) {
    await page.waitForURL((url) => url.pathname.startsWith("/coach") || url.pathname.startsWith("/player"));
  }
}

/** The app's own alert (excludes Next.js's route announcer, which also has role="alert"). */
export function appAlert(page: Page) {
  return page.locator('[role="alert"]:not(#__next-route-announcer__)');
}

export async function expectRtl(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
}
