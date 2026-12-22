import { expect, test } from "@playwright/test";
import { ADMIN, MAMA_TOLU, dropLimits, formWith, resetDemo, sidebarBadge, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await resetDemo(page);
});

test("a support message gets a note, is closed and opened again", async ({ page }) => {
  await signIn(page, ADMIN, "/admin/support");
  await expect(sidebarBadge(page, "Support")).toHaveText(/^3/);
  await expect(page.locator("tbody tr")).toHaveCount(3);

  await page.getByRole("link", { name: /Changing the delivery address/ }).click();
  await expect(page.getByText("Can my next order go to our Lekki office")).toBeVisible();

  const form = formWith(page, "note");
  await form.getByRole("button", { name: "Add note only" }).click();
  await expect(page.getByText("Write the note first.")).toBeVisible();

  await form.locator('[name="note"]').fill("Replied by email: yes, add the Lekki address at checkout.");
  await form.getByRole("button", { name: "Close message" }).click();
  await expect(page.getByText("Message closed.")).toBeVisible();
  await expect(page.getByText("Replied by email: yes, add the Lekki address at checkout.").first()).toBeVisible();
  await expect(sidebarBadge(page, "Support")).toHaveText(/^2/);
  // After a successful save the note box starts empty again.
  await expect(form.locator('[name="note"]')).toHaveValue("");

  await form.getByRole("button", { name: "Open again" }).click();
  await expect(page.getByText("Message opened again.")).toBeVisible();
  await expect(sidebarBadge(page, "Support")).toHaveText(/^3/);
});

test("a dish is hidden with a reason the kitchen sees, then published again", async ({ page }) => {
  await signIn(page, ADMIN, "/admin/catalogue");
  await page.getByRole("link", { name: /Party jollof rice and chicken/ }).first().click();

  const form = formWith(page, "reason");
  await dropLimits(form.locator('[name="reason"]'));
  await form.locator('[name="reason"]').fill("bad");
  await form.getByRole("button", { name: "Hide dish" }).click();
  await expect(page.getByText("Give the vendor a reason of at least 5 characters.")).toBeVisible();
  await expect(form.locator('[name="reason"]')).toHaveValue("bad");

  await form.locator('[name="reason"]').fill("The photo doesn't match the dish.");
  await form.getByRole("button", { name: "Hide dish" }).click();
  await expect(page.getByText("Dish hidden. The vendor sees your reason in their catalogue.")).toBeVisible();
  await expect(page.getByText("Hidden from customers")).toBeVisible();
  const dishPage = page.url();

  await signIn(page, MAMA_TOLU, "/vendor/menus");
  await expect(page.getByText("The photo doesn't match the dish.").first()).toBeVisible();

  await signIn(page, ADMIN, new URL(dishPage).pathname);
  await page.getByRole("button", { name: "Publish again" }).click();
  await expect(page.getByText("Dish published again.")).toBeVisible();
});
