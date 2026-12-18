import { expect, type Locator, type Page } from "@playwright/test";

export const ADMIN = "Bufer Feast admin";
export const KEMI = "Kemi Adeyemi";
export const MAMA_TOLU = "Mama Tolu's Kitchen";

/**
 * Puts the demo back to its sample data and signs everyone out. Refuses to
 * run unless the server is in demo mode, so these tests can never change real
 * data.
 */
export async function resetDemo(page: Page) {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in to the demo" })).toBeVisible();
  await page.getByRole("button", { name: "Reset all demo data" }).click();
  await expect(page.getByText("The demo was reset to its original sample data.")).toBeVisible();
}

/** Signs in as one of the demo accounts, then opens `path` if given. */
export async function signIn(page: Page, account: string, path?: string) {
  await page.goto(path ? `/login?redirect=${encodeURIComponent(path)}` : "/login");
  const card = page.locator("main form").filter({ hasText: account });
  await card.getByRole("button").click();
  await expect(page).not.toHaveURL(/\/login/);
  if (path) await expect(page).toHaveURL(new RegExp(escapeRegExp(path.split("?")[0])));
}

/** The form that has a field with this name, e.g. "reference". */
export function formWith(page: Page, field: string): Locator {
  return page.locator("form").filter({ has: page.locator(`[name="${field}"]`) });
}

/**
 * Lifts the browser's own limits on a field (max, minimum length), so a test
 * can send a value the server has to refuse.
 */
export async function dropLimits(field: Locator) {
  await field.evaluate((element) => {
    element.removeAttribute("max");
    element.removeAttribute("minlength");
  });
}

/** The count badge beside a sidebar link, e.g. Support. */
export function sidebarBadge(page: Page, label: string): Locator {
  return page
    .locator("aside nav")
    .getByRole("link", { name: new RegExp(`^${label}`) })
    .locator("span")
    .filter({ hasText: /^\d+/ });
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
