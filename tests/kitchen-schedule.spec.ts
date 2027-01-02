import { test, expect } from "@playwright/test";
import { orderScheduleError, takingOrdersNow, validOrderDate, windowForTime } from "../src/lib/kitchen-schedule";
test("Lagos hours control instant and future orders", () => {
  const hours = "Mon, Wed · 08:00–18:00";
  const now = new Date("2027-01-04T09:00:00+01:00");
  expect(takingOrdersNow(true, hours, now)).toBe(true);
  expect(takingOrdersNow(false, hours, now)).toBe(false);
  expect(takingOrdersNow(true, hours, new Date("2027-01-05T09:00:00+01:00"))).toBe(false);
  expect(orderScheduleError("2027-01-06", "12:30", hours, now)).toBeNull();
  expect(orderScheduleError("2027-01-05", "12:30", hours, now)).not.toBeNull();
  expect(orderScheduleError("2027-01-04", "08:30", hours, now)).not.toBeNull();
  expect(validOrderDate("2027-02-30")).toBe(false);
  expect(windowForTime("17:00")).toBe("evening");
});
