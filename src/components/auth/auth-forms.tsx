"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  activateAccount,
  requestPasswordReset,
  signIn,
  signUpCoach,
  updatePassword,
  type AuthFormState,
} from "@/app/auth/actions";

function Message({ state }: { state: AuthFormState }) {
  const { t } = useI18n();
  if (state?.error) return <FormMessage tone="error">{t(`auth.${state.error}` as TranslationKey)}</FormMessage>;
  if (state?.success) return <FormMessage tone="success">{t(`auth.${state.success}` as TranslationKey)}</FormMessage>;
  return null;
}

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const { t } = useI18n();
  const [state, action] = useActionState(signIn, initialError ? { error: initialError } : undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      <Message state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label={t("auth.email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" dir="ltr" required />
      </Field>
      <Field label={t("auth.password")} htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      </Field>
      <div className="flex justify-end">
        <Link href="/auth/forgot-password" className="text-sm font-medium text-primary hover:underline">
          {t("auth.forgotPassword")}
        </Link>
      </div>
      <SubmitButton size="lg" className="w-full" pendingLabel={t("auth.loggingIn")}>
        {t("auth.loginButton")}
      </SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { t } = useI18n();
  const [state, action] = useActionState(requestPasswordReset, undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      <Message state={state} />
      <Field label={t("auth.email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" dir="ltr" required />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingLabel={t("common.loading")}>
        {t("auth.sendResetLink")}
      </SubmitButton>
    </form>
  );
}

function PasswordFields() {
  const { t } = useI18n();
  return (
    <>
      <Field label={t("auth.newPassword")} htmlFor="password" hint={t("auth.passwordTooShort")}>
        <Input id="password" name="password" type="password" autoComplete="new-password" dir="ltr" minLength={8} required />
      </Field>
      <Field label={t("auth.confirmPassword")} htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" dir="ltr" minLength={8} required />
      </Field>
    </>
  );
}

export function ResetPasswordForm() {
  const { t } = useI18n();
  const [state, action] = useActionState(updatePassword, undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      <Message state={state} />
      <PasswordFields />
      <SubmitButton size="lg" className="w-full" pendingLabel={t("common.saving")}>
        {t("auth.resetButton")}
      </SubmitButton>
    </form>
  );
}

export function ActivateForm({ token, email }: { token: string; email: string }) {
  const { t } = useI18n();
  const [state, action] = useActionState(activateAccount, undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      <Message state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label={t("auth.email")} htmlFor="email">
        <Input id="email" value={email} readOnly disabled dir="ltr" />
      </Field>
      <PasswordFields />
      <SubmitButton size="lg" className="w-full" pendingLabel={t("common.saving")}>
        {t("auth.activateButton")}
      </SubmitButton>
    </form>
  );
}

export function CoachSignupForm() {
  const { t } = useI18n();
  const [state, action] = useActionState(signUpCoach, undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      <Message state={state} />
      <Field label={t("auth.coachName")} htmlFor="coachName">
        <Input id="coachName" name="coachName" autoComplete="name" required />
      </Field>
      <Field label={t("auth.businessName")} htmlFor="businessName">
        <Input id="businessName" name="businessName" defaultValue="MakeAName" required />
      </Field>
      <Field label={t("auth.email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" dir="ltr" required />
      </Field>
      <PasswordFields />
      <Field label={t("auth.signupCode")} htmlFor="code">
        <Input id="code" name="code" autoComplete="off" dir="ltr" required />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingLabel={t("common.saving")}>
        {t("auth.signupButton")}
      </SubmitButton>
    </form>
  );
}
