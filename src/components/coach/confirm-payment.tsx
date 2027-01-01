import { getI18n } from "@/i18n/server";
import { PAYMENT_METHODS } from "@/lib/validation/management";
import { ActionForm } from "@/components/ui/action-form";
import { Select } from "@/components/ui/form";
import { confirmPayment } from "@/app/coach/players/actions";

export async function ConfirmPayment({ paymentId, method }: { paymentId: string; method: string }) {
  const { t, dict } = await getI18n();
  return (
    <ActionForm action={confirmPayment.bind(null, paymentId)} submitLabel={t("manage.confirmPayment")} className="flex flex-wrap items-center gap-2">
      <Select name="method" defaultValue={method} aria-label={t("manage.method")} className="w-40">
        {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{dict.paymentMethod[m]}</option>)}
      </Select>
    </ActionForm>
  );
}
