import { localDateKey } from "@/lib/format";

export const PERIODS = [3, 6, 12] as const;
export type Period = (typeof PERIODS)[number];
export const parsePeriod = (value: string | null | undefined): Period => PERIODS.find((p) => String(p) === value) ?? 6;

/** The last `count` calendar months as YYYY-MM, oldest first, including the current one. */
export function lastMonths(count: number, now = new Date()): string[] {
  const [y, m] = localDateKey(now).split("-").map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - count + i, 1)).toISOString().slice(0, 7));
}

export interface PaymentRow { amount: number; refunded_amount: number; paid_at: string | null }
export interface SessionRow { player_id: string; start_time: string; status: string }

/** Money kept: what was paid, minus refunds. */
export const netAmount = (p: PaymentRow) => Number(p.amount) - Number(p.refunded_amount);

export function summarize(months: string[], payments: PaymentRow[], sessions: SessionRow[], now = new Date()) {
  const blank = () => ({ income: 0, held: 0, canceled: 0, late: 0, noShow: 0 });
  const byMonth = new Map(months.map((m) => [m, blank()]));
  const byPlayer = new Map<string, { held: number; canceled: number; noShow: number; last: string | null }>();
  let unmarked = 0;
  for (const p of payments) {
    const row = p.paid_at && byMonth.get(localDateKey(p.paid_at).slice(0, 7));
    if (row) row.income += netAmount(p);
  }
  for (const s of sessions) {
    const row = byMonth.get(localDateKey(s.start_time).slice(0, 7));
    if (!row) continue;
    const player = byPlayer.get(s.player_id) ?? { held: 0, canceled: 0, noShow: 0, last: null };
    byPlayer.set(s.player_id, player);
    if (s.status === "completed") {
      row.held++;
      player.held++;
      if (!player.last || s.start_time > player.last) player.last = s.start_time;
    } else if (s.status === "no_show") { row.noShow++; player.noShow++; }
    else if (s.status === "late_canceled") { row.late++; player.canceled++; }
    else if (s.status === "canceled") { row.canceled++; player.canceled++; }
    else if (new Date(s.start_time) < now) unmarked++;
  }
  const rows = months.map((month) => ({ month, ...byMonth.get(month)! }));
  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + pick(r), 0);
  const held = sum((r) => r.held);
  const missed = sum((r) => r.late + r.noShow);
  return {
    rows,
    byPlayer,
    unmarked,
    income: sum((r) => r.income),
    held,
    // Cancelling in good time is not a missed session.
    attendance: held + missed === 0 ? null : Math.round((held / (held + missed)) * 100),
    trained: [...byPlayer.values()].filter((p) => p.held > 0).length,
  };
}
