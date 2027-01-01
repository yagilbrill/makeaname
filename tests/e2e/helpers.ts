import { expect, type Cookie, type Page } from "@playwright/test";

const sessions = new Map<string, { cookies: Cookie[]; home: string }>();

/**
 * Signs in through the real login form the first time an account is used, then
 * reuses that session: the app allows only 8 sign-ins per account in 10 minutes.
 */
export async function login(page: Page, email: string, password = "demo1234", { expectFailure = false } = {}) {
  const saved = sessions.get(email);
  if (saved && !expectFailure) {
    await page.context().addCookies(saved.cookies);
    await page.goto(saved.home);
    await expect(page).toHaveURL((url) => url.pathname === saved.home);
    return;
  }
  await page.goto("/auth/login");
  await page.getByLabel(/אימייל|Email/).fill(email);
  await page.getByLabel(/^סיסמה$|^Password$/).fill(password);
  await page.getByRole("button", { name: /^התחברות$|^Sign in$/ }).click();
  if (!expectFailure) {
    await page.waitForURL((url) => url.pathname.startsWith("/coach") || url.pathname.startsWith("/player"), { timeout: 30_000 });
    const cookies = (await page.context().cookies()).filter((c) => c.name.startsWith("sb-"));
    if (cookies.length > 0) sessions.set(email, { cookies, home: new URL(page.url()).pathname });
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
