import "server-only";
import { createClient } from "@/lib/supabase/server";
import { periodBounds } from "@/lib/format";
import { availableCredits } from "@/lib/packages/credits";
import type { CoachSettings } from "@/lib/settings/defaults";

const LIVE_STATUSES = ["scheduled", "completed", "pending_approval"] as const;
const DAY = 86_400_000;

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}

function sum(rows: { amount: number | string }[] | null) {
  return (rows ?? []).reduce((acc, row) => acc + Number(row.amount), 0);
}

export type ActionItemKind =
  | "no_credits"
  | "expiring"
  | "expired"
  | "unpaid"
  | "failed_payment"
  | "no_plan"
  | "no_feedback"
  | "canceled"
  | "inactive"
  | "pending_approval";

export interface ActionItem {
  kind: ActionItemKind;
  severity: "danger" | "warning" | "info";
  playerId: string;
  sessionId?: string;
  playerName: string;
  at?: string | null;
  meta?: Record<string, string | number>;
}

export async function getCoachDashboard(coachId: string, settings: CoachSettings, now = new Date()) {
  const supabase = await createClient();
  const today = periodBounds("day", now);
  const week = periodBounds("week", now);
  const month = periodBounds("month", now);
  const prevWeekStart = new Date(week.start.getTime() - 7 * DAY);
  const prevMonth = periodBounds("month", new Date(month.start.getTime() - DAY));
  const expiryHorizon = new Date(now.getTime() + settings.expiry_reminder_days * DAY);

  const sessionColumns =
    "id, start_time, end_time, status, training_type, plan, player_id, " +
    "players(first_name, last_name, profile_image_path), " +
    "player_packages(total_credits, used_credits, reserved_credits), training_locations(name)";

  const [
    players,
    todaySessions,
    weekCount,
    prevWeekCount,
    revenueMonth,
    revenuePrev,
    openPayments,
    packages,
    recentSessions,
    upcoming,
  ] = await Promise.all([
    supabase.from("players").select("id, first_name, last_name, status").eq("coach_id", coachId),
    supabase
      .from("training_sessions")
      .select(sessionColumns)
      .eq("coach_id", coachId)
      .gte("start_time", today.start.toISOString())
      .lt("start_time", today.end.toISOString())
      .order("start_time"),
    supabase
      .from("training_sessions")
      .select("id", { count: "exact", head: true })
      .eq("coach_id", coachId)
      .in("status", [...LIVE_STATUSES])
      .gte("start_time", week.start.toISOString())
      .lt("start_time", week.end.toISOString()),
    supabase
      .from("training_sessions")
      .select("id", { count: "exact", head: true })
      .eq("coach_id", coachId)
      .in("status", [...LIVE_STATUSES])
      .gte("start_time", prevWeekStart.toISOString())
      .lt("start_time", week.start.toISOString()),
    supabase
      .from("payments")
      .select("amount")
      .eq("coach_id", coachId)
      .eq("status", "paid")
      .gte("paid_at", month.start.toISOString())
      .lt("paid_at", month.end.toISOString()),
    supabase
      .from("payments")
      .select("amount")
      .eq("coach_id", coachId)
      .eq("status", "paid")
      .gte("paid_at", prevMonth.start.toISOString())
      .lt("paid_at", prevMonth.end.toISOString()),
    supabase
      .from("payments")
      .select("id, amount, status, player_id, created_at")
      .eq("coach_id", coachId)
      .in("status", ["pending", "failed"]),
    supabase
      .from("player_packages")
      .select("id, player_id, name, status, total_credits, used_credits, reserved_credits, expires_at")
      .eq("coach_id", coachId)
      .in("status", ["active", "expired", "pending_payment", "frozen"]),
    supabase
      .from("training_sessions")
      .select("id, player_id, start_time, status, plan, canceled_at, session_summaries(id)")
      .eq("coach_id", coachId)
      .gte("start_time", new Date(now.getTime() - 120 * DAY).toISOString())
      .lt("start_time", new Date(now.getTime() + 7 * DAY).toISOString())
      .order("start_time", { ascending: false }),
    supabase
      .from("training_sessions")
      .select(sessionColumns)
      .eq("coach_id", coachId)
      .eq("status", "scheduled")
      .gte("start_time", today.end.toISOString())
      .order("start_time")
      .limit(3),
  ]);

  for (const result of [players, todaySessions, revenueMonth, revenuePrev, openPayments, packages, recentSessions, upcoming]) {
    if (result.error) throw result.error;
  }

  const playerRows = players.data ?? [];
  const nameOf = new Map(playerRows.map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
  const activePlayers = playerRows.filter((p) => p.status === "active");

  const todayRows = (todaySessions.data ?? []) as unknown as TodaySession[];
  const todayLive = todayRows.filter((s) => (LIVE_STATUSES as readonly string[]).includes(s.status));
  const remainingToday = todayLive.filter((s) => s.status === "scheduled" && new Date(s.start_time) > now).length;

  const packageRows = packages.data ?? [];
  const activePackages = packageRows.filter((p) => p.status === "active" && p.expires_at && new Date(p.expires_at) >= now);
  const expiring = activePackages.filter((p) => new Date(p.expires_at!) <= expiryHorizon);

  // Sessions left per player with a package in use, lowest first.
  const balances = activePlayers
    .map((p) => ({
      playerId: p.id,
      playerName: nameOf.get(p.id)!,
      packages: activePackages.filter((pkg) => pkg.player_id === p.id),
    }))
    .filter((p) => p.packages.length > 0)
    .map(({ packages: own, ...p }) => ({ ...p, remaining: own.reduce((n, pkg) => n + availableCredits(pkg), 0) }))
    .sort((a, b) => a.remaining - b.remaining)
    .slice(0, 8);

  const monthRevenue = sum(revenueMonth.data);
  const prevMonthRevenue = sum(revenuePrev.data);
  const open = openPayments.data ?? [];

  // ------------------------------------------------------------------ action center
  const items: ActionItem[] = [];
  const sessions = recentSessions.data ?? [];

  for (const player of activePlayers) {
    const own = packageRows.filter((p) => p.player_id === player.id);
    const usable = own.filter((p) => p.status === "active" && p.expires_at && new Date(p.expires_at) >= now);
    const hasPending = own.some((p) => p.status === "pending_payment" || p.status === "frozen");
    if (!hasPending && usable.every((p) => availableCredits(p) === 0)) {
      const expired = own.find((p) => p.status === "expired" || (p.status === "active" && p.expires_at && new Date(p.expires_at) < now));
      if (expired && usable.length === 0) {
        items.push({ kind: "expired", severity: "danger", playerId: player.id, playerName: nameOf.get(player.id)!, at: expired.expires_at });
      } else {
        items.push({ kind: "no_credits", severity: "danger", playerId: player.id, playerName: nameOf.get(player.id)! });
      }
    }

    // Inactive: no live session in the last N days and nothing upcoming.
    const own_sessions = sessions.filter((s) => s.player_id === player.id);
    const last = own_sessions.find((s) => s.status === "completed");
    const upcoming = own_sessions.some((s) => s.status === "scheduled" && new Date(s.start_time) > now);
    const threshold = now.getTime() - settings.inactive_player_days * DAY;
    if (!upcoming && (!last || new Date(last.start_time).getTime() < threshold) && own.length > 0) {
      const days = last ? Math.floor((now.getTime() - new Date(last.start_time).getTime()) / DAY) : settings.inactive_player_days;
      items.push({ kind: "inactive", severity: "info", playerId: player.id, playerName: nameOf.get(player.id)!, meta: { days } });
    }
  }

  for (const pkg of expiring) {
    items.push({ kind: "expiring", severity: "warning", playerId: pkg.player_id, playerName: nameOf.get(pkg.player_id) ?? "", at: pkg.expires_at });
  }
  for (const payment of open) {
    items.push({
      kind: payment.status === "failed" ? "failed_payment" : "unpaid",
      severity: payment.status === "failed" ? "danger" : "warning",
      playerId: payment.player_id,
      playerName: nameOf.get(payment.player_id) ?? "",
      meta: { amount: Number(payment.amount) },
    });
  }
  for (const s of sessions) {
    const start = new Date(s.start_time);
    if (s.status === "pending_approval") {
      items.push({ kind: "pending_approval", severity: "warning", playerId: s.player_id, playerName: nameOf.get(s.player_id) ?? "", at: s.start_time });
    } else if (s.status === "scheduled" && start > now && !s.plan) {
      items.push({ kind: "no_plan", severity: "info", playerId: s.player_id, playerName: nameOf.get(s.player_id) ?? "", at: s.start_time });
    } else if (
      s.status === "completed" &&
      start.getTime() > now.getTime() - 14 * DAY &&
      (!s.session_summaries || (Array.isArray(s.session_summaries) && s.session_summaries.length === 0))
    ) {
      items.push({ kind: "no_feedback", sessionId: s.id, severity: "info", playerId: s.player_id, playerName: nameOf.get(s.player_id) ?? "", at: s.start_time });
    } else if (
      (s.status === "canceled" || s.status === "late_canceled") &&
      s.canceled_at &&
      new Date(s.canceled_at).getTime() > now.getTime() - 3 * DAY
    ) {
      items.push({ kind: "canceled", severity: "info", playerId: s.player_id, playerName: nameOf.get(s.player_id) ?? "", at: s.start_time });
    }
  }

  const order = { danger: 0, warning: 1, info: 2 } as const;
  items.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    kpis: {
      activePlayers: activePlayers.length,
      sessionsToday: todayLive.length,
      remainingToday,
      sessionsWeek: weekCount.count ?? 0,
      sessionsPrevWeek: prevWeekCount.count ?? 0,
      revenueMonth: monthRevenue,
      revenuePrevMonth: prevMonthRevenue,
      openPayments: open.length,
      openPaymentsAmount: open.reduce((acc, p) => acc + Number(p.amount), 0),
      expiringPackages: expiring.length,
    },
    today: todayRows,
    upcoming: (upcoming.data ?? []) as unknown as TodaySession[],
    balances,
    actionItems: items,
  };
}

export interface TodaySession {
  id: string;
  start_time: string;
  end_time: string;
  status: string;
  training_type: string;
  plan: string | null;
  player_id: string;
  players: { first_name: string; last_name: string; profile_image_path: string | null } | null;
  player_packages: { total_credits: number; used_credits: number; reserved_credits: number } | null;
  training_locations: { name: string } | null;
}
