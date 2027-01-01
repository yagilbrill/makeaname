import { describe, expect, it } from "vitest";
import he from "@/i18n/dictionaries/he";
import { matchesWaiting, weekdayNames } from "@/lib/calendar/waiting";
import { renderNotification } from "@/lib/notifications/render";
import { waitingSchema } from "@/lib/validation/calendar";

const tuesday = ["2027-01-05T14:00:00Z", "2027-01-05T15:00:00Z"] as const; // 16:00-17:00 in Israel

describe("waiting list", () => {
  it("matches local days and hours", () => {
    const p = { preferred_days: [0, 2], preferred_time_start: "16:00:00", preferred_time_end: "17:00:00" };
    expect(matchesWaiting(p, ...tuesday)).toBe(true);
    expect(matchesWaiting({ ...p, preferred_days: [3] }, ...tuesday)).toBe(false);
    expect(matchesWaiting({ ...p, preferred_time_start: "16:15:00" }, ...tuesday)).toBe(false);
    expect(matchesWaiting({ ...p, preferred_time_end: "16:45:00" }, ...tuesday)).toBe(false);
    expect(matchesWaiting({ preferred_days: [], preferred_time_start: null, preferred_time_end: null }, ...tuesday)).toBe(true);
  });
  it("names the week from Sunday", () => expect(weekdayNames("en")[0]).toBe("Sunday"));
  it("validates what the player asks for", () => {
    expect(waitingSchema.parse({ days: ["2", "0", "2"], from: "", to: "", notes: "" })).toEqual({ days: [0, 2], from: null, to: null, notes: null });
    expect(waitingSchema.safeParse({ days: ["7"] }).success).toBe(false);
    expect(waitingSchema.safeParse({ days: [], from: "18:00", to: "16:00" }).success).toBe(false);
  });
  it("fills in counts and dates, including zero", () => {
    const row = { type: "low_balance", title: "x", message: "stored", data: { remaining: 0 } };
    expect(renderNotification(row, he, "he").message).toContain(": 0.");
    expect(renderNotification({ ...row, type: "package_expiring", data: { remaining: 2, expires_at: "2027-01-06T21:59:59Z" } }, he, "he").message).toContain("06.01.2027");
  });
});
