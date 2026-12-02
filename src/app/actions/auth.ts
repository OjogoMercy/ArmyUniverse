"use server";

import { siteOrigin } from "@/lib/site-origin";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, NOT_CONFIGURED_MESSAGE } from "@/lib/supabase/config";
import { MEMBERS, PLANETS } from "@/lib/constants";

export type FormState = {
  ok?: boolean;
  /** Sign-up finished but the email must be confirmed first. */
  status?: "check-email";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

const memberSlugs = MEMBERS.map((m) => m.slug) as [string, ...string[]];
const planetSlugs = PLANETS.map((p) => p.slug) as [string, ...string[]];

const signUpSchema = z
  .object({
    nickname: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_]{3,20}$/, "3–20 characters: letters, numbers or underscores."),
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
    password: z.string().min(8, "Use at least 8 characters."),
    planet: z.enum(planetSlugs).catch("lilac-moon"),
    bias: z.enum(memberSlugs).optional().or(z.literal("").transform(() => undefined)),
    wrecker: z.enum(memberSlugs).optional().or(z.literal("").transform(() => undefined)),
  })
  .refine((v) => !v.bias || !v.wrecker || v.bias !== v.wrecker, {
    path: ["wrecker"],
    message: "Your bias wrecker can't be your bias.",
  });

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/home";
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    nickname: String(formData.get("nickname") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  if (!isSupabaseConfigured()) return { message: NOT_CONFIGURED_MESSAGE, values };

  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors, values };
  }
  const { nickname, email, password, planet, bias, wrecker } = parsed.data;

  const supabase = await createClient();
  const { data: available, error: availErr } = await supabase.rpc("nickname_available", {
    p_nickname: nickname,
  });
  if (availErr) return { message: "We couldn't check that nickname. Try again.", values };
  if (!available) {
    return { fieldErrors: { nickname: `${nickname} is already taken. Try another.` }, values };
  }

  const origin = await siteOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { nickname, planet, bias: bias ?? "", wrecker: wrecker ?? "" },
      emailRedirectTo: `${origin}/auth/confirm?next=/home`,
    },
  });

  if (error) {
    const msg = /registered|exists/i.test(error.message)
      ? "That email already has an ARMY ID. Log in instead."
      : /database error/i.test(error.message)
        ? "That nickname was just taken. Try another."
        : error.message;
    return { message: msg, values };
  }

  // Email confirmation off → signed in straight away.
  if (data.session) redirect("/home");

  return { ok: true, status: "check-email", values };
}

export async function logIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { email };
  if (!isSupabaseConfigured()) return { message: NOT_CONFIGURED_MESSAGE, values };
  if (!email || !password) return { message: "Enter your email and password.", values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (!/confirm/i.test(error.message)) return { message: "That email and password don't match.", values };
    // Right password, unconfirmed email (often an expired or pre-used link):
    // send a fresh confirmation link rather than leaving them stuck.
    const origin = await siteOrigin();
    const { error: resendErr } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${origin}/auth/confirm?next=/home` },
    });
    return {
      message: resendErr
        ? "Confirm your email first. Check your inbox (and spam) for the link, or try again in a few minutes."
        : "Confirm your email first. We've just sent you a fresh link. Open it on this device.",
      values,
    };
  }
  redirect(safeNext(formData.get("next")));
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isSupabaseConfigured()) return { message: NOT_CONFIGURED_MESSAGE, values: { email } };
  if (!z.email().safeParse(email).success) {
    return { message: "Enter a valid email address.", values: { email } };
  }
  const supabase = await createClient();
  const origin = await siteOrigin();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm?next=/reset-password`,
  });
  // Same answer whether or not the email exists.
  return { ok: true, message: "If that email has an ARMY ID, a reset link is on its way." };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { message: "Use at least 8 characters." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { message: "That reset link has expired. Request a new one." };
  redirect("/home");
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
