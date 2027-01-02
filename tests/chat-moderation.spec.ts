import { test, expect } from "@playwright/test";
import { diversionReason } from "../src/lib/chat-moderation";
test("screen likely off-platform messages without blocking meal planning", () => {
  expect(diversionReason("Can I order soup for 30 people next Tuesday?")).toBeNull();
  expect(diversionReason("Can you prepare by 10:30?")).toBeNull();
  expect(diversionReason("Please contact me on WhatsApp")).toBeTruthy();
  expect(diversionReason("Call +234 801 234 5678")).toBeTruthy();
  expect(diversionReason("Email me at example@example.com")).toBeTruthy();
  expect(diversionReason("Pay me directly")).toBeTruthy();
  expect(diversionReason("Visit https://example.com")).toBeTruthy();
});
