import { expect, test } from "@playwright/test";
import { ADMIN, MAMA_TOLU, dropLimits, formWith, resetDemo, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await resetDemo(page);
});

test("a payout is checked against what's owed, recorded, and shown to the kitchen", async ({ page }) => {
  await signIn(page, ADMIN, "/admin/payouts");
  await page.getByRole("link", { name: MAMA_TOLU }).first().click();
  await expect(page.getByText("₦100,800 owed")).toBeVisible();

  await page.getByRole("button", { name: "Show full number" }).click();
  await expect(page.getByText("0000000000")).toBeVisible();

  const form = formWith(page, "reference");
  const amount = form.locator('[name="amount"]');
  await dropLimits(amount);
  await amount.fill("200000");
  await form.locator('[name="reference"]').fill("DEMO-TRF-0102");
  await form.getByRole("button", { name: "Record payout" }).click();
  await expect(page.getByText("That's more than the kitchen is owed (₦100,800).")).toBeVisible();

  // A refused submit keeps what was typed, so only the amount changes.
  await expect(amount).toHaveValue("200000");
  await expect(form.locator('[name="reference"]')).toHaveValue("DEMO-TRF-0102");
  await amount.fill("60000");
  await form.getByRole("button", { name: "Record payout" }).click();
  await expect(page.getByText("Payout of ₦60,000 recorded.")).toBeVisible();
  await expect(page.getByText("₦40,800 owed").first()).toBeVisible();
  // After a successful save the form starts empty again.
  await expect(form.locator('[name="reference"]')).toHaveValue("");

  await signIn(page, MAMA_TOLU, "/vendor/settlements");
  await expect(page.getByText("DEMO-TRF-0102")).toBeVisible();
});

test("the activity log records admin actions, filters them and exports a CSV", async ({ page }) => {
  await signIn(page, ADMIN, "/admin/payouts");
  await page.getByRole("link", { name: MAMA_TOLU }).first().click();
  await page.getByRole("button", { name: "Show full number" }).click();
  await expect(page.getByText("0000000000")).toBeVisible();

  await page.goto("/admin/team");
  const log = page.getByRole("table", { name: "Admin activity" });
  await expect(log.locator("tbody tr").first()).toContainText("Viewed Mama Tolu's Kitchen's full bank account number");

  await page.goto("/admin/team?type=payouts&period=all");
  await expect(log.locator("tbody tr")).toHaveCount(1);
  await expect(log).toContainText("Recorded a ₦40,500 payout to Mama Tolu's Kitchen");

  await page.goto("/admin/team?q=Chidi&period=all");
  await expect(log.locator("tbody tr")).toHaveCount(1);
  await expect(log).toContainText("Closed a support message from Chidi Okafor");

  const csv = await page.request.get("/admin/team/export?period=all");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  const lines = (await csv.text()).trim().split(/\r?\n/);
  expect(lines[0]).toBe("When (Lagos),Admin,What happened,Reason or note,Type,Action code");
  expect(lines.length).toBeGreaterThan(5);

  await page.goto("/admin/team?type=exports");
  await expect(log.locator("tbody tr").first()).toContainText("Downloaded bufer-feast-admin-activity");

  await page.getByRole("link", { name: /^Admins/ }).click();
  await expect(page.getByText("(you)")).toBeVisible();
});

test("approving a vendor needs every check ticked", async ({ page }) => {
  await signIn(page, ADMIN, "/admin/vendors");
  await page.getByRole("link", { name: /Chops by Ada/ }).first().click();

  const approve = page.getByRole("button", { name: "Approve", exact: true });
  await expect(approve).toBeDisabled();
  const checks = page.locator("fieldset").first().getByRole("checkbox");
  const count = await checks.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) await checks.nth(i).check();
  await expect(approve).toBeEnabled();

  await approve.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Approve Chops by Ada?");
  await dialog.getByRole("button", { name: "Approve vendor" }).click();
  await expect(page.getByRole("status").first()).toBeVisible();

  await page.goto("/admin");
  await expect(page.getByText("Review 1 vendor application")).toHaveCount(0);
});
