"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import { Button } from "./button";
import { FormMessage } from "./form";
import type { ComponentProps } from "react";

export type FormState = { ok: true } | { ok: false; error: string } | undefined;
export type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/**
 * Form bound to a server action. Submitting through a transition (rather than
 * the `action` prop) keeps what the user typed when the server returns an error.
 */
export function ActionForm({
  action,
  submitLabel,
  variant,
  size,
  resetOnSuccess = false,
  className = "space-y-4",
  children,
}: {
  action: FormAction;
  submitLabel: string;
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  resetOnSuccess?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const [state, dispatch, pending] = useActionState(action, undefined);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  };

  return (
    <form ref={form} onSubmit={onSubmit} className={className}>
      {children}
      {state && !pending && (
        <FormMessage tone={state.ok ? "success" : "error"}>
          {state.ok ? t("common.saved") : t(`errors.${state.error}` as TranslationKey)}
        </FormMessage>
      )}
      <Button type="submit" variant={variant} size={size} disabled={pending} aria-busy={pending}>
        {pending ? t("common.saving") : submitLabel}
      </Button>
    </form>
  );
}
