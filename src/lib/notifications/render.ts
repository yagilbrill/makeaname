import type { Dictionary } from "@/i18n/dictionaries/he";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/translate";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";

export interface NotificationRow {
  type: string;
  title: string;
  message: string;
  data: unknown;
}

/**
 * Notifications store a machine type + data payload. Render them in the
 * reader's current language; fall back to the stored (Hebrew) text for
 * types without a translation (e.g. free-text coach messages).
 */
export function renderNotification(row: NotificationRow, dict: Dictionary, locale: Locale): { title: string; message: string } {
  const templates = dict.notificationText as Record<string, { title: string; message: string } | undefined>;
  const template = templates[row.type];
  if (!template) return { title: row.title, message: row.message };

  const data = (row.data && typeof row.data === "object" ? row.data : {}) as Record<string, unknown>;
  const params: Record<string, string> = {
    when: typeof data.start_time === "string" ? formatDateTime(data.start_time, locale) : "",
    player: typeof data.player_name === "string" ? data.player_name : "",
    content: typeof data.content_title === "string" ? data.content_title : "",
    count: typeof data.remaining === "number" ? String(data.remaining) : "",
    date: typeof data.expires_at === "string" ? formatDate(data.expires_at, locale) : "",
    package: typeof data.package_name === "string" ? data.package_name : "",
    amount: typeof data.amount === "number" || typeof data.amount === "string" ? formatCurrency(Number(data.amount), locale) : "",
  };
  // If the template needs a value the payload lacks, keep the stored text.
  const needed = [...template.message.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  if (needed.some((key) => !params[key])) return { title: template.title, message: row.message };
  return { title: template.title, message: interpolate(template.message, params) };
}
