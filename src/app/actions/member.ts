"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type CheckInResult = { ok: boolean; awarded: number; already: boolean; error?: string };

/** "Raise my lightstick": the daily check-in (+5, streak bonuses). */
export async function checkIn(): Promise<CheckInResult> {
  if (!isSupabaseConfigured()) return { ok: false, awarded: 0, already: false, error: "Not connected" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_in");
  if (error) return { ok: false, awarded: 0, already: false, error: "Couldn't raise your light. Try again." };
  refresh();
  const r = data as { awarded: number; already_checked_in: boolean };
  return { ok: true, awarded: r.awarded, already: r.already_checked_in };
}

/** Set (path) or remove (null) your profile picture. The file is already
 *  uploaded to the avatars bucket by the browser; this records it and
 *  deletes the previous file. */
export async function saveAvatar(path: string | null): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Not connected" };
  if (path !== null && !/^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/.test(path)) {
    return { ok: false, error: "That upload doesn't look right. Try again." };
  }
  const supabase = await createClient();
  const { data: oldPath, error } = await supabase.rpc("set_avatar", { p_path: path });
  if (error) return { ok: false, error: "Couldn't save your picture. Try again." };
  if (oldPath && oldPath !== path) {
    await supabase.storage.from("avatars").remove([oldPath as string]);
  }
  refresh();
  return { ok: true };
}

export async function castColourVote(optionId: string): Promise<{ ok: boolean; error?: string }> {
  if (!/^[0-9a-f-]{36}$/.test(optionId)) return { ok: false, error: "Unknown colour." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cast_colour_vote", { p_option: optionId });
  if (error) return { ok: false, error: /closed/.test(error.message) ? error.message : "Your colour vote didn't go through." };
  return { ok: true };
}

/** Fan Zone: save a batch of Borahae sends (the server rate-limits). */
export async function sendBorahae(count: number): Promise<{ ok: boolean; total?: number; capped?: boolean }> {
  if (!isSupabaseConfigured()) return { ok: false };
  const n = Math.max(0, Math.min(10, Math.floor(count)));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_borahae", { p_count: n });
  if (error) return { ok: false };
  const r = data as { total: number; capped: boolean };
  return { ok: true, total: r.total, capped: r.capped };
}

/** Fan Zone: all 7 stars lit → OT7 Keeper badge (first time only). */
export async function completeOt7(): Promise<{ ok: boolean; firstTime?: boolean }> {
  if (!isSupabaseConfigured()) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("complete_ot7");
  if (error) return { ok: false };
  return { ok: true, firstTime: (data as { first_time: boolean }).first_time };
}

/** Dismiss the level-up moment. */
export async function acknowledgeLevelUp() {
  if (!isSupabaseConfigured()) return;
  const supabase = await createClient();
  await supabase.rpc("ack_level_up");
  refresh();
}
