import type { Dictionary } from "@/i18n/dictionaries/he";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { PackageDisplayStatus } from "@/lib/packages/credits";

const sessionTone: Record<string, BadgeTone> = {
  scheduled: "info",
  completed: "success",
  canceled: "neutral",
  late_canceled: "warning",
  no_show: "danger",
  pending_approval: "warning",
};

export function SessionStatusBadge({ status, dict }: { status: string; dict: Dictionary }) {
  const label = (dict.sessionStatus as Record<string, string>)[status] ?? status;
  return <Badge tone={sessionTone[status] ?? "neutral"} dot>{label}</Badge>;
}

const packageTone: Record<PackageDisplayStatus, BadgeTone> = {
  pending_payment: "warning",
  active: "success",
  low_balance: "warning",
  expired: "danger",
  completed: "neutral",
  frozen: "info",
  canceled: "neutral",
};

export function PackageStatusBadge({ status, dict }: { status: PackageDisplayStatus; dict: Dictionary }) {
  return <Badge tone={packageTone[status]}>{dict.packageStatus[status]}</Badge>;
}

const paymentTone: Record<string, BadgeTone> = {
  pending: "warning",
  paid: "success",
  failed: "danger",
  refunded: "neutral",
  partially_refunded: "neutral",
  canceled: "neutral",
};

export function PaymentStatusBadge({ status, dict }: { status: string | null; dict: Dictionary }) {
  if (!status) return <span className="text-subtle">—</span>;
  const label = (dict.paymentStatus as Record<string, string>)[status] ?? status;
  return <Badge tone={paymentTone[status] ?? "neutral"}>{label}</Badge>;
}

const playerTone: Record<string, BadgeTone> = { active: "success", invited: "info", inactive: "neutral", archived: "neutral" };

export function PlayerStatusBadge({ status, dict }: { status: string; dict: Dictionary }) {
  const label = (dict.playerStatus as Record<string, string>)[status] ?? status;
  return <Badge tone={playerTone[status] ?? "neutral"} dot>{label}</Badge>;
}

const topicTone: Record<string, BadgeTone> = { not_started: "neutral", in_progress: "info", needs_reinforcement: "warning", completed: "success" };

export function TopicStatusBadge({ status, dict }: { status: string; dict: Dictionary }) {
  const label = (dict.topicStatus as Record<string, string>)[status] ?? status;
  return <Badge tone={topicTone[status] ?? "neutral"}>{label}</Badge>;
}
