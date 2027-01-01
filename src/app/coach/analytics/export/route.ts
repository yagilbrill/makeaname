import type { NextRequest } from "next/server";
import { getI18n } from "@/i18n/server";
import { netAmount, parsePeriod } from "@/lib/analytics";
import { requireCoach } from "@/lib/auth/session";
import { toCsv } from "@/lib/csv";
import { getPaidPayments, getPeriodSessions } from "@/lib/data/analytics";
import { formatDate, formatTime, localDateKey } from "@/lib/format";

export async function GET(request: NextRequest) {
  const ctx = await requireCoach();
  const { t, dict, locale } = await getI18n();
  const period = parsePeriod(request.nextUrl.searchParams.get("months"));
  const type = request.nextUrl.searchParams.get("type") === "sessions" ? "sessions" : "payments";
  const name = (p: { first_name: string; last_name: string } | null) => (p ? `${p.first_name} ${p.last_name}` : "");
  const label = (map: object, key: string) => (map as Record<string, string>)[key] ?? key;

  const csv = type === "payments"
    ? toCsv(
        [t("calendar.date"), t("calendar.player"), t("analytics.paid"), t("analytics.refunded"), t("analytics.net"), t("analytics.method"), t("players.colStatus"), t("analytics.notes")],
        (await getPaidPayments(ctx.coach.id, period)).map((p) => [
          formatDate(p.paid_at!, locale), name(p.players), Number(p.amount), Number(p.refunded_amount), netAmount(p), label(dict.paymentMethod, p.method), label(dict.paymentStatus, p.status), p.notes,
        ]),
      )
    : toCsv(
        [t("calendar.date"), t("calendar.from"), t("calendar.to"), t("calendar.player"), t("players.colStatus"), t("calendar.location")],
        (await getPeriodSessions(ctx.coach.id, period)).map((s) => [
          formatDate(s.start_time, locale), formatTime(s.start_time, locale), formatTime(s.end_time, locale), name(s.players), label(dict.sessionStatus, s.status), s.training_locations?.name,
        ]),
      );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}-${localDateKey(new Date())}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
