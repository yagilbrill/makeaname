"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { MapPin } from "lucide-react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form";
import { Shirt } from "@/components/ui/shirt";
import { takeSlot } from "./actions";

export interface SlotDay {
  key: string;
  weekday: string;
  date: string;
  month: string;
  slots: { start: string; time: string; place: string | null }[];
}

/** Day, then time, then what it costs. Nothing is booked until the last button. */
export function SlotPicker({ days, limit, left, movingId, requestKey }: { days: SlotDay[]; limit: string; left: number; movingId: string | null; requestKey: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const day = days.find((d) => d.key === dayKey) ?? days[0];
  const monthOf = (d: SlotDay) => d.key.slice(0, 7);
  const months = days.filter((d, i) => i === 0 || monthOf(d) !== monthOf(days[i - 1]));
  const pickDay = (key: string) => { setDayKey(key); setStart(null); setResult(null); };
  const slot = day?.slots.find((s) => s.start === start);
  const confirmPanel = useRef<HTMLElement>(null);
  // On a phone the panel opens below the fold, behind the bottom bar.
  useEffect(() => {
    if (start) confirmPanel.current?.scrollIntoView({ block: "nearest" });
  }, [start]);
  const after = Math.max(0, left - (movingId ? 0 : 1));

  const confirm = () => {
    if (!slot || !day) return;
    const when = `${day.weekday} ${day.date}, ${slot.time}`;
    startTransition(async () => {
      const response = await takeSlot(slot.start, `${requestKey}:${slot.start}`, movingId);
      setStart(null);
      setResult(response.ok
        ? { ok: true, text: t(movingId ? "calendar.moved" : "calendar.booked", { when }) }
        : { ok: false, text: t(`errors.${response.error}` as TranslationKey) });
      if (response.ok && movingId) router.replace("/player/calendar");
    });
  };

  return (
    <div className="space-y-7">
      {result && <FormMessage tone={result.ok ? "success" : "error"}>{result.text}</FormMessage>}
      {!day ? <p>{t("calendar.noSlots")}</p> : (
        <>
          <section>
            <h3 className="text-xl font-bold">{t("calendar.chooseDay")}</h3>
            <p className="mb-3 text-muted">{limit}</p>
            {months.length > 1 && (
              <div className="mb-4 flex flex-wrap gap-x-6 border-b border-border" data-testid="slot-months">
                {months.map((m) => {
                  const active = monthOf(m) === monthOf(day);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => pickDay(m.key)}
                      className={cn("-mb-px min-h-11 border-b-4 px-1 text-lg font-bold", active ? "border-primary text-primary" : "border-transparent hover:border-primary/40")}
                    >
                      {m.month}
                    </button>
                  );
                })}
              </div>
            )}
            <div key={monthOf(day)} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-wrap md:px-0" data-testid="slot-days">
              {days.filter((d) => monthOf(d) === monthOf(day)).map((d) => (
                <button
                  key={d.key}
                  type="button"
                  aria-pressed={d.key === day.key}
                  onClick={() => pickDay(d.key)}
                  className={cn(
                    "flex w-20 shrink-0 flex-col items-center rounded-lg border px-2 py-2.5 transition-colors",
                    d.key === day.key ? "border-primary bg-primary text-white" : "border-border-strong hover:bg-primary-soft",
                  )}
                >
                  <span className="font-semibold">{d.weekday}</span>
                  <span className="mt-1 text-xl font-bold leading-none tabular">{d.date}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-xl font-bold">{t("calendar.chooseTime")}</h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" data-testid="slot-times">
              {day.slots.map((s) => (
                <button
                  key={s.start}
                  type="button"
                  aria-pressed={s.start === start}
                  onClick={() => { setStart(s.start); setResult(null); }}
                  className={cn(
                    "rounded-lg border py-3 text-2xl font-bold leading-none transition-colors tabular",
                    s.start === start ? "border-primary bg-sky text-fg" : "border-border-strong text-primary hover:bg-primary-soft",
                  )}
                >
                  {s.time}
                </button>
              ))}
            </div>
          </section>

          {slot && (
            <section ref={confirmPanel} data-testid="slot-confirm" className="scroll-mb-24 grid grid-cols-[5.5rem_1fr] items-center gap-5 rounded-2xl bg-sky p-5 sm:grid-cols-[8rem_1fr]">
              <Shirt value={after} label={t(movingId ? "calendar.moveFree" : "calendar.afterBooking", { count: after })} className="w-full" />
              <div className="space-y-2">
                <p className="text-xl font-bold">{day.weekday} {day.date}, <bdi className="tabular">{slot.time}</bdi></p>
                {slot.place && <p className="flex items-center gap-1.5"><MapPin className="size-4 shrink-0" aria-hidden />{slot.place}</p>}
                <p>{t(movingId ? "calendar.moveFree" : "calendar.afterBooking", { count: after })}</p>
                <Button size="lg" onClick={confirm} disabled={pending} aria-busy={pending}>
                  {pending ? t("common.saving") : t(movingId ? "calendar.confirmMove" : "calendar.confirmBook")}
                </Button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
