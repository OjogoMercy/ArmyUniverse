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

/** Dismiss the level-up moment. */
export async function acknowledgeLevelUp() {
  if (!isSupabaseConfigured()) return;
  const supabase = await createClient();
  await supabase.rpc("ack_level_up");
  refresh();
}
