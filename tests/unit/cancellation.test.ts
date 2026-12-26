import { describe, expect, it } from "vitest";
import { canSelfReschedule, evaluateCancellation } from "@/lib/bookings/cancellation";

const NOW = new Date("2027-03-01T10:00:00Z");
const hoursFromNow = (h: number) => new Date(NOW.getTime() + h * 3_600_000);

describe("evaluateCancellation", () => {
  const deduct = { cancellation_window_hours: 24, late_cancellation_policy: "deduct" as const };
  const approval = { cancellation_window_hours: 24, late_cancellation_policy: "approval" as const };

  it("is free more than 24 hours before", () => {
    expect(evaluateCancellation(hoursFromNow(25), deduct, NOW)).toBe("free");
    expect(evaluateCancellation(hoursFromNow(24), deduct, NOW)).toBe("free");
  });
  it("deducts within the window when configured to deduct", () => {
    expect(evaluateCancellation(hoursFromNow(23.9), deduct, NOW)).toBe("late_deduct");
  });
  it("requires approval within the window when configured", () => {
    expect(evaluateCancellation(hoursFromNow(2), approval, NOW)).toBe("late_approval");
  });
  it("is not allowed once the session started", () => {
    expect(evaluateCancellation(hoursFromNow(0), deduct, NOW)).toBe("not_allowed");
    expect(evaluateCancellation(hoursFromNow(-1), deduct, NOW)).toBe("not_allowed");
  });
  it("respects a custom window", () => {
    expect(evaluateCancellation(hoursFromNow(10), { ...deduct, cancellation_window_hours: 6 }, NOW)).toBe("free");
  });
});

describe("canSelfReschedule", () => {
  it("is allowed only outside the cancellation window", () => {
    expect(canSelfReschedule(hoursFromNow(30), { cancellation_window_hours: 24 }, NOW)).toBe(true);
    expect(canSelfReschedule(hoursFromNow(5), { cancellation_window_hours: 24 }, NOW)).toBe(false);
  });
});
