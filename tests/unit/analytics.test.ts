import { describe, expect, it } from "vitest";
import { lastMonths, parsePeriod, summarize } from "@/lib/analytics";
import { monthGridDays, shiftMonth } from "@/lib/calendar/layout";
import { toCsv } from "@/lib/csv";

const now = new Date("2027-01-15T10:00:00Z");
const s = (player_id: string, start_time: string, status: string) => ({ player_id, start_time, status });

describe("analytics", () => {
  it("lists months across a year end", () => {
    expect(lastMonths(3, now)).toEqual(["2026-11", "2026-12", "2027-01"]);
    // Already February in Israel, still January in UTC.
    expect(lastMonths(1, new Date("2027-01-31T22:30:00Z"))).toEqual(["2027-02"]);
    expect([parsePeriod("12"), parsePeriod("99"), parsePeriod(null)]).toEqual([12, 6, 6]);
  });
  it("counts money and sessions in the Israeli month, net of refunds", () => {
    const r = summarize(lastMonths(2, now), [
      { amount: 1000, refunded_amount: 200, paid_at: "2026-12-31T22:30:00Z" },
      { amount: 500, refunded_amount: 0, paid_at: "2026-12-10T10:00:00Z" },
      { amount: 300, refunded_amount: 300, paid_at: "2026-12-11T10:00:00Z" },
    ], [
      s("a", "2026-12-31T22:30:00Z", "completed"), s("a", "2026-12-01T10:00:00Z", "completed"), s("b", "2026-12-02T10:00:00Z", "no_show"),
      s("b", "2026-12-03T10:00:00Z", "canceled"), s("b", "2026-12-04T10:00:00Z", "late_canceled"), s("b", "2026-12-05T10:00:00Z", "scheduled"),
    ], now);
    expect(r.rows.map((x) => x.income)).toEqual([500, 800]);
    expect(r.rows.map((x) => x.held)).toEqual([1, 1]);
    expect(r).toMatchObject({ income: 1300, held: 2, attendance: 50, trained: 1, unmarked: 1 });
    expect(r.byPlayer.get("a")?.last).toBe("2026-12-31T22:30:00Z");
  });
  it("has no attendance figure without sessions", () => expect(summarize(["2027-01"], [], [], now).attendance).toBeNull());
  it("writes spreadsheets safely", () => {
    expect(toCsv(["שם", "x"], [['a "b", c', -5], ["=HYPERLINK(1)", null]])).toBe("\uFEFFשם,x\r\n\"a \"\"b\"\", c\",-5\r\n'=HYPERLINK(1),\r\n");
  });
});

describe("month view", () => {
  it("covers the month with whole weeks and nothing more", () => {
    const jan = monthGridDays("2027-01");
    expect([jan[0], jan.at(-1), jan.length]).toEqual(["2026-12-27", "2027-02-06", 42]);
    expect(monthGridDays("2026-02").length).toBe(28);
    expect([shiftMonth("2027-01", -1), shiftMonth("2026-12", 1)]).toEqual(["2026-12-01", "2027-01-01"]);
  });
});
