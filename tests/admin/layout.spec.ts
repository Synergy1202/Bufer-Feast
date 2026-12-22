import { expect, test } from "@playwright/test";
import { ADMIN, resetDemo, signIn } from "./helpers";

const PAGES = [
  "/admin",
  "/admin/vendors",
  "/admin/customers",
  "/admin/orders",
  "/admin/problems",
  "/admin/support",
  "/admin/catalogue",
  "/admin/logistics",
  "/admin/financials",
  "/admin/payouts",
  "/admin/reports",
  "/admin/team",
  "/admin/team?tab=admins",
];

test.beforeEach(async ({ page }) => {
  await resetDemo(page);
  await signIn(page, ADMIN, "/admin");
});

test("every admin page loads without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const path of PAGES) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator("main h1, main [role=heading][aria-level='1']").first(), path).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("on a short window the sidebar keeps Sign out inside it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 620 });
  await page.goto("/admin/team");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const aside = page.locator("aside");
  const signOut = aside.getByRole("button", { name: "Sign out" });
  await expect(signOut).toBeInViewport();
  const asideBox = await aside.boundingBox();
  const buttonBox = await signOut.boundingBox();
  expect(buttonBox && asideBox && buttonBox.y + buttonBox.height <= asideBox.y + asideBox.height).toBeTruthy();
});

test("on a phone no admin page scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of PAGES) {
    await page.goto(path);
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(fits, path).toBeTruthy();
  }
});
