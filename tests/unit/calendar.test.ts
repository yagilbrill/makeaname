import { describe, expect, it } from "vitest";
import { dateChunks, daySegment, hourRange, isDateKey, weekOf } from "@/lib/calendar/layout";
import { zonedDateTime, zonedMidnight } from "@/lib/format";
import { calendarErrorCode, exceptionSchema, hoursSchema } from "@/lib/validation/calendar";

describe("calendar", () => {
  it("turns an Israeli wall-clock time into the right instant in winter and summer", () => {
    expect(zonedDateTime("2027-01-03", "16:00").toISOString()).toBe("2027-01-03T14:00:00.000Z");
    expect(zonedDateTime("2027-07-04", "16:00").toISOString()).toBe("2027-07-04T13:00:00.000Z");
    // Clocks go forward on Friday 26 March 2027 at 02:00.
    expect(zonedDateTime("2027-03-26", "01:30").toISOString()).toBe("2027-03-25T23:30:00.000Z");
    expect(zonedDateTime("2027-03-26", "08:00").toISOString()).toBe("2027-03-26T05:00:00.000Z");
    expect(zonedMidnight("2027-03-27").toISOString()).toBe("2027-03-26T21:00:00.000Z");
  });
  it("starts weeks on Sunday and crosses year ends", () => {
    expect(weekOf("2027-01-01")).toEqual(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(weekOf("2027-01-03")[0]).toBe("2027-01-03");
  });
  it("covers a long booking range without gaps or overlaps", () => {
    expect(dateChunks("2027-01-01", "2027-04-01", 62)).toEqual([{ from: "2027-01-01", to: "2027-03-03" }, { from: "2027-03-04", to: "2027-04-01" }]);
    expect(dateChunks("2027-01-01", "2027-01-01", 62)).toEqual([{ from: "2027-01-01", to: "2027-01-01" }]);
  });
  it("rejects dates that do not exist", () => {
    expect(isDateKey("2027-02-30")).toBe(false);
    expect(isDateKey("2027-02-28")).toBe(true);
    expect(isDateKey(undefined)).toBe(false);
  });
  it("splits time off that spans several days", () => {
    const from = zonedDateTime("2027-01-03", "18:00").toISOString();
    const to = zonedDateTime("2027-01-05", "00:00").toISOString();
    expect(daySegment("2027-01-02", from, to)).toBeNull();
    expect(daySegment("2027-01-03", from, to)).toEqual({ from: 1080, to: 1440 });
    expect(daySegment("2027-01-04", from, to)).toEqual({ from: 0, to: 1440 });
    expect(daySegment("2027-01-05", from, to)).toBeNull();
  });
  it("draws enough hours for what is on the calendar", () => {
    expect(hourRange([])).toEqual({ first: 8, last: 20 });
    expect(hourRange([{ from: 930, to: 1290 }])).toEqual({ first: 15, last: 22 });
    expect(hourRange([{ from: 1380, to: 1440 }])).toEqual({ first: 23, last: 24 });
  });
  it("explains invalid hours and incomplete extra hours", () => {
    const hours = hoursSchema.safeParse({ day_of_week: "0", start_time: "18:00", end_time: "16:00", location_id: "" });
    expect(hours.success || calendarErrorCode(hours.error)).toBe("invalid_time_range");
    const extra = exceptionSchema.safeParse({ type: "extra_availability", from_date: "2027-01-03", to_date: "", from_time: "", to_time: "" });
    expect(extra.success || calendarErrorCode(extra.error)).toBe("times_required");
    expect(exceptionSchema.safeParse({ type: "vacation", from_date: "2027-01-03", to_date: "", from_time: "", to_time: "", title: "" }).success).toBe(true);
  });
});
