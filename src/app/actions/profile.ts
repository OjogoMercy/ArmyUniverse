"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireMember } from "@/lib/dal";
import { MEMBERS, PLANETS } from "@/lib/constants";

export type Result = { ok: boolean; message?: string; completed?: boolean };

const memberSlug = z.enum(MEMBERS.map((m) => m.slug) as [string, ...string[]]).nullable();
const studioSchema = z
  .object({
    orb: z.string().regex(/^[a-z-]{2,20}$/),
    charm: z.string().regex(/^[a-z-]{2,20}$/),
    effect: z.string().regex(/^[a-z-]{2,20}$/).nullable(),
    frame: z.string().regex(/^[a-z-]{2,20}$/).nullable(),
    holo: z.boolean(),
    stickers: z.array(z.enum(["tape", "heart", "word", "star", "planet", "seven"])).max(6),
    bias: memberSlug,
    wrecker: memberSlug,
  })
  .refine((s) => !s.bias || !s.wrecker || s.bias !== s.wrecker, { message: "Your bias wrecker can't be your bias." });
export type StudioInput = z.input<typeof studioSchema>;

/** Save the photocard studio + bias/wrecker together ("Save my card"). */
export async function saveStudio(input: StudioInput): Promise<Result> {
  await requireMember();
  const parsed = studioSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check your card." };
  const { bias, wrecker, ...card } = parsed.data;
  const supabase = await createClient();
  const p1 = await supabase.rpc("update_profile", { p: { bias: bias ?? "", wrecker: wrecker ?? "" } });
  if (p1.error) return { ok: false, message: "Couldn't save your bias." };
  const { data, error } = await supabase.rpc("save_photocard", { p: card });
  if (error) return { ok: false, message: /locked/.test(error.message) ? "One of those items is still locked." : "Couldn't save your card." };
  refresh();
  return { ok: true, completed: Boolean((data as { profile_completed: boolean }).profile_completed) };
}

const identitySchema = z.object({
  nickname: z.string().trim().regex(/^[A-Za-z0-9_]{3,20}$/, "3–20 letters, numbers or underscores."),
  planet: z.enum(PLANETS.map((p) => p.slug) as [string, ...string[]]),
});

export async function updateIdentity(input: z.input<typeof identitySchema>): Promise<Result> {
  await requireMember();
  const parsed = identitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_profile", { p: parsed.data });
  if (error) return { ok: false, message: /taken/.test(error.message) ? error.message : "Couldn't save your changes." };
  refresh();
  return { ok: true, message: "Saved." };
}

export async function changeEmail(email: string): Promise<Result> {
  await requireMember();
  const parsed = z.email().safeParse(email.trim().toLowerCase());
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };
  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { error } = await supabase.auth.updateUser({ email: parsed.data }, { emailRedirectTo: `${origin}/auth/confirm?next=/me` });
  if (error) return { ok: false, message: /registered|exists/i.test(error.message) ? "That email already has an ARMY ID." : "Couldn't change your email." };
  return { ok: true, message: "Check both inboxes: confirm the change from the link we sent." };
}

export async function changePassword(password: string): Promise<Result> {
  await requireMember();
  if (password.length < 8) return { ok: false, message: "Use at least 8 characters." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: /same/i.test(error.message) ? "That's your current password." : "Couldn't change your password." };
  return { ok: true, message: "Password updated." };
}

/** Permanently delete your ARMY ID (asks for your nickname to confirm). */
export async function deleteAccount(confirmNickname: string): Promise<Result> {
  const me = await requireMember();
  if (confirmNickname.trim() !== me.nickname) return { ok: false, message: "Type your nickname exactly to confirm." };
  const supabase = await createClient();
  if (me.avatar_path) await supabase.storage.from("avatars").remove([me.avatar_path]);
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { ok: false, message: "Account deletion isn't set up on this server yet." };
  }
  const { error } = await admin.auth.admin.deleteUser(me.id);
  if (error) return { ok: false, message: "Couldn't delete your account. Try again." };
  await supabase.auth.signOut();
  redirect("/");
}
