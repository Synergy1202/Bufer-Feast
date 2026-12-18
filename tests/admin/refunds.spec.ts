import { expect, test } from "@playwright/test";
import { ADMIN, dropLimits, formWith, KEMI, resetDemo, sidebarBadge, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await resetDemo(page);
});

test("a problem report is resolved with a refund, and the customer sees it", async ({ page }) => {
  await signIn(page, ADMIN, "/admin/problems");
  await expect(sidebarBadge(page, "Problems")).toHaveText(/^1/);
  await page.getByRole("link", { name: /Missing items/ }).first().click();
  await expect(page.getByText("We ordered 15 packs of jollof")).toBeVisible();

  const form = formWith(page, "outcome");
  await form.getByLabel(/Refunded the customer/).check();
  const amount = form.locator('[name="amount"]');
  await dropLimits(amount);
  await amount.fill("50000");
  const reference = form.locator('[name="reference"]');
  if (await reference.count()) await reference.fill("DEMO-RF-0101");
  await form.locator('[name="note"]').fill("Sorry, 3 packs were missing. We've refunded them.");
  await form.getByRole("button", { name: "Resolve report" }).click();
  await expect(page.getByText("That's more than is left to refund (₦45,500).")).toBeVisible();

  // A refused submit keeps what was typed, so only the amount changes.
  await expect(form.getByLabel(/Refunded the customer/)).toBeChecked();
  await expect(form.locator('[name="note"]')).toHaveValue("Sorry, 3 packs were missing. We've refunded them.");
  if (await reference.count()) await expect(reference).toHaveValue("DEMO-RF-0101");
  await amount.fill("8400");
  await form.getByRole("button", { name: "Resolve report" }).click();
  // Once resolved the form goes, so check the report's new state and history.
  await expect(page.getByText("Resolved · refunded")).toBeVisible();
  await expect(page.getByText(/recorded a refund of ₦8,400/)).toBeVisible();
  await expect(sidebarBadge(page, "Problems")).toHaveCount(0);

  await signIn(page, KEMI, "/orders");
  await page.locator('main a[href^="/orders/"]').filter({ hasText: /98E89275/i }).first().click();
  await expect(page.getByText("Sorry, 3 packs were missing. We've refunded them.")).toBeVisible();
  await expect(page.getByText(/₦8,400/).first()).toBeVisible();
});

test("a problem can be resolved without a refund, and needs a note", async ({ page }) => {
  await signIn(page, ADMIN, "/admin/problems");
  await page.getByRole("link", { name: /Missing items/ }).first().click();

  const form = formWith(page, "outcome");
  await form.getByLabel(/^No refund/).check();
  await dropLimits(form.locator('[name="note"]'));
  await form.locator('[name="note"]').fill("ok");
  await form.getByRole("button", { name: "Resolve report" }).click();
  await expect(page.getByText("Write a note for the customer of at least 5 characters.")).toBeVisible();

  await expect(form.getByLabel(/^No refund/)).toBeChecked();
  await expect(form.locator('[name="note"]')).toHaveValue("ok");
  await form.locator('[name="note"]').fill("The kitchen sent the missing packs the same evening.");
  await form.getByRole("button", { name: "Resolve report" }).click();
  await expect(page.getByText("Resolved · no refund")).toBeVisible();
  await expect(page.getByText(/resolved it without a refund/)).toBeVisible();
});

test("a refund on a cancelled order is recorded and clears the Financials warning", async ({ page }) => {
  await signIn(page, ADMIN, "/admin/financials?period=all");
  await expect(page.getByText(/1 cancelled order hasn't been fully refunded \(₦93,500 still to send\)/)).toBeVisible();

  await page.goto("/admin/orders?q=D55785D7");
  await page.getByRole("link", { name: /#D55785D7/ }).first().click();
  await expect(page.getByText("Cancelled after payment")).toBeVisible();

  const form = formWith(page, "amount");
  const amount = form.locator('[name="amount"]');
  await dropLimits(amount);
  await amount.fill("100000");
  await form.locator('[name="reference"]').fill("DEMO-RF-0102");
  await form.locator('[name="reason"]').fill("Kitchen cancelled the order after payment.");
  await form.getByRole("button", { name: "Record refund" }).click();
  await expect(page.getByText("That's more than is left to refund (₦93,500).")).toBeVisible();

  await expect(form.locator('[name="reference"]')).toHaveValue("DEMO-RF-0102");
  await expect(form.locator('[name="reason"]')).toHaveValue("Kitchen cancelled the order after payment.");
  await amount.fill("93500");
  await form.getByRole("button", { name: "Record refund" }).click();
  // A full refund closes the form, so check the order's new state.
  await expect(page.getByText("Refunded in full").first()).toBeVisible();
  await expect(page.locator('[name="amount"]')).toHaveCount(0);

  await page.goto("/admin/financials?period=all");
  await expect(page.getByText(/hasn't been fully refunded/)).toHaveCount(0);
});
