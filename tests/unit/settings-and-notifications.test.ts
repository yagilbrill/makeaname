import { describe, expect, it } from "vitest";
import { DEFAULT_COACH_SETTINGS, resolveCoachSettings } from "@/lib/settings/defaults";
import { renderNotification } from "@/lib/notifications/render";
import { percentChange } from "@/lib/data/coach-dashboard";
import he from "@/i18n/dictionaries/he";
import en from "@/i18n/dictionaries/en";

describe("coach settings", () => {
  it("fills defaults and ignores invalid values", () => {
    const s = resolveCoachSettings({ session_duration_minutes: 75, break_minutes: -5, late_cancellation_policy: "nope" });
    expect(s.session_duration_minutes).toBe(75);
    expect(s.break_minutes).toBe(DEFAULT_COACH_SETTINGS.break_minutes);
    expect(s.late_cancellation_policy).toBe("deduct");
    expect(resolveCoachSettings(null)).toEqual(DEFAULT_COACH_SETTINGS);
  });
  it("defaults to a 24h cancellation window", () => {
    expect(DEFAULT_COACH_SETTINGS.cancellation_window_hours).toBe(24);
  });
});

describe("notification rendering", () => {
  const row = {
    type: "booking_confirmed",
    title: "האימון נקבע",
    message: "נקבע לך אימון ב-01.03.2027 17:00.",
    data: { start_time: "2027-03-07T15:00:00Z" },
  };
  it("renders typed notifications in the reader's language", () => {
    expect(renderNotification(row, en, "en").title).toBe("Session booked");
    expect(renderNotification(row, en, "en").message).toContain("17:00");
    expect(renderNotification(row, he, "he").message).toContain("17:00");
  });
  it("falls back to stored text for unknown types or missing data", () => {
    expect(renderNotification({ ...row, type: "coach_message" }, en, "en").message).toBe(row.message);
    expect(renderNotification({ ...row, data: {} }, en, "en").message).toBe(row.message);
  });
});

describe("dashboard comparisons", () => {
  it("computes percent change vs previous period", () => {
    expect(percentChange(120, 100)).toBe(20);
    expect(percentChange(80, 100)).toBe(-20);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(50, 0)).toBeNull();
  });
});
