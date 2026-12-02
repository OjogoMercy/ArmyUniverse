"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import {
  logIn,
  requestPasswordReset,
  updatePassword,
  type FormState,
} from "@/app/actions/auth";

const label = "font-mono text-[12px] font-semibold tracking-[0.12em] uppercase";
const input =
  "min-h-12 px-0.5 border-0 border-b-2 border-night bg-transparent text-night font-medium text-[17px] w-full";

export function PaperCard({ title, accent, form, children }: { title: string; accent: string; form: string; children: React.ReactNode }) {
  return (
    <div className="au-paper relative w-full max-w-[480px] rounded-lg bg-paper text-night p-6 sm:p-10 flex flex-col gap-6 shadow-[0_30px_60px_rgba(0,0,0,.35)]">
      <span aria-hidden className="absolute -top-3 left-10 w-[110px] h-[24px] bg-lavender/70 -rotate-3" />
      <div className="flex flex-wrap justify-between items-end gap-3 pb-4 border-b-2 border-night">
        <h1 className="display text-[34px] sm:text-[44px] leading-[0.95]">
          {title} <span className="serif-i">{accent}</span>
        </h1>
        <span className="eyebrow">{form}</span>
      </div>
      {children}
    </div>
  );
}

function Alert({ state }: { state: FormState }) {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={`rounded-xl border-2 border-night px-4 py-3 text-[14px] font-semibold ${state.ok ? "bg-blue/50" : "bg-rose/40"}`}
    >
      {state.message}
    </p>
  );
}

const submitClass =
  "inline-flex items-center justify-center min-h-14 px-6 rounded-full bg-night text-ink font-semibold text-[16px] cursor-pointer disabled:opacity-60 w-full sm:w-auto";

export function LoginForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState<FormState, FormData>(logIn, {});
  const linkError = params.get("error") === "link";
  return (
    <PaperCard title="Welcome" accent="back" form="FORM 0614">
      <form action={action} className="flex flex-col gap-6" noValidate>
        <input type="hidden" name="next" value={params.get("next") ?? "/home"} />
        {linkError && !state.message && (
          <p role="alert" className="rounded-xl border-2 border-night px-4 py-3 text-[14px] font-semibold bg-rose/40">
            That email link has expired or was already used. Try logging in. If your email still needs confirming, we’ll send you a fresh link.
          </p>
        )}
        <Alert state={state} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="li-email" className={label}>Email</label>
          <input id="li-email" name="email" type="email" inputMode="email" autoComplete="email" defaultValue={state.values?.email} className={input} />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between items-baseline gap-3">
            <label htmlFor="li-pass" className={label}>Password</label>
            <Link href="/forgot-password" className="text-[13px] font-semibold underline">Forgot it?</Link>
          </div>
          <input id="li-pass" name="password" type="password" autoComplete="current-password" className={input} />
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t-2 border-night">
          <span className="text-[14px] text-ink-soft">
            New here? <Link href="/#join" className="text-night font-semibold underline">Get your ARMY ID</Link>
          </span>
          <button type="submit" disabled={pending} className={submitClass}>
            {pending ? "Opening…" : "Log in"}
          </button>
        </div>
      </form>
    </PaperCard>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {});
  return (
    <PaperCard title="Lost your" accent="key?" form="FORM 0615">
      <p className="text-[15px] text-ink-soft -mt-2">Enter the email on your ARMY ID and we’ll send a link to set a new password.</p>
      <form action={action} className="flex flex-col gap-6" noValidate>
        <Alert state={state} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fp-email" className={label}>Email</label>
          <input id="fp-email" name="email" type="email" inputMode="email" autoComplete="email" defaultValue={state.values?.email} className={input} />
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t-2 border-night">
          <Link href="/login" className="text-[14px] text-night font-semibold underline">Back to log in</Link>
          <button type="submit" disabled={pending} className={submitClass}>
            {pending ? "Sending…" : "Send reset link"}
          </button>
        </div>
      </form>
    </PaperCard>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, {});
  return (
    <PaperCard title="New" accent="password" form="FORM 0616">
      <form action={action} className="flex flex-col gap-6" noValidate>
        <Alert state={state} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rp-pass" className={label}>New password</label>
          <input id="rp-pass" name="password" type="password" autoComplete="new-password" placeholder="8+ characters" className={input} />
        </div>
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Saving…" : "Save and enter the universe"}
        </button>
      </form>
    </PaperCard>
  );
}
