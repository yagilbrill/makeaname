import { describe, expect, it } from "vitest";
import { addDaysToKey, dayOfWeek, formatCurrency, formatDate, formatTime, localDateKey, periodBounds, zonedMidnight } from "@/lib/format";

describe("Israeli formatting", () => {
  it("formats ILS currency in both languages", () => {
    expect(formatCurrency(1760, "he")).toMatch(/1,760/);
    expect(formatCurrency(1760, "he")).toContain("₪");
    expect(formatCurrency(1760, "en")).toContain("₪");
  });
  it("formats dates as DD.MM.YYYY in Asia/Jerusalem", () => {
    // 22:30 UTC on Mar 14 is already Mar 15 in Israel (UTC+2).
    expect(formatDate("2027-03-14T22:30:00Z", "he")).toBe("15.03.2027");
  });
  it("formats 24h times in Israel time, DST-aware", () => {
    expect(formatTime("2027-01-10T15:00:00Z", "he")).toBe("17:00"); // winter UTC+2
    expect(formatTime("2027-07-10T14:00:00Z", "he")).toBe("17:00"); // summer UTC+3
  });
});

describe("time zone math", () => {
  it("computes local date keys", () => {
    expect(localDateKey("2027-03-14T22:30:00Z")).toBe("2027-03-15");
  });
  it("finds local midnight across DST", () => {
    expect(zonedMidnight("2027-01-10").toISOString()).toBe("2027-01-09T22:00:00.000Z");
    expect(zonedMidnight("2027-07-10").toISOString()).toBe("2027-07-09T21:00:00.000Z");
  });
  it("uses Sunday as the first day of the week", () => {
    expect(dayOfWeek("2027-03-07")).toBe(0); // Sunday
    const week = periodBounds("week", new Date("2027-03-10T12:00:00Z")); // Wednesday
    expect(week.startKey).toBe("2027-03-07");
    expect(week.endKey).toBe("2027-03-14");
  });
  it("computes month bounds", () => {
    const month = periodBounds("month", new Date("2027-12-15T12:00:00Z"));
    expect(month.startKey).toBe("2027-12-01");
    expect(month.endKey).toBe("2028-01-01");
  });
  it("adds days to keys across month ends", () => {
    expect(addDaysToKey("2027-02-27", 2)).toBe("2027-03-01");
  });
});
