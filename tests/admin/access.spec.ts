import { expect, test } from "@playwright/test";
import { ADMIN, KEMI, MAMA_TOLU, resetDemo, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await resetDemo(page);
});

test("signed-out visitors are sent to sign in, and can't download reports", async ({ page }) => {
  for (const path of ["/admin", "/admin/payouts", "/admin/team"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }

  for (const path of ["/admin/team/export", "/admin/financials/export"]) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBeGreaterThanOrEqual(300);
    expect(response.status(), path).toBeLessThan(400);
    expect(response.headers().location, path).toContain("/login");
  }
});

test("customers and kitchens can't open admin pages", async ({ page }) => {
  for (const account of [KEMI, MAMA_TOLU]) {
    await signIn(page, account);
    await page.goto("/admin/payouts");
    await expect(page).not.toHaveURL(/\/admin/);
    const response = await page.request.get("/admin/team/export", { maxRedirects: 0 });
    expect(response.headers()["content-type"] ?? "").not.toContain("text/csv");
  }
});

test("the admin sees every section, and the old Security page moved to Team", async ({ page }) => {
  await signIn(page, ADMIN, "/admin");
  const nav = page.locator("aside nav");
  for (const label of [
    "Overview",
    "Vendors",
    "Customers",
    "Orders",
    "Problems",
    "Support",
    "Catalogue",
    "Logistics",
    "Financials",
    "Payouts",
    "Reports",
    "Team",
  ]) {
    await expect(nav.getByRole("link", { name: new RegExp(`^${label}`) })).toBeVisible();
  }

  await page.goto("/admin/security");
  await expect(page).toHaveURL(/\/admin\/team\?tab=admins/);
  await expect(page.getByRole("heading", { name: "How admin access works" })).toBeVisible();
});

test("the overview lists what's waiting", async ({ page }) => {
  await signIn(page, ADMIN, "/admin");
  const waiting = page.getByRole("heading", { name: "Needs attention" }).locator("..");
  await expect(waiting).toContainText("Review 1 vendor application");
  await expect(waiting).toContainText("Resolve 1 order problem");
  await expect(waiting).toContainText("Answer 3 support messages");
  await expect(waiting).toContainText("2 paid orders awaiting kitchens");
});
