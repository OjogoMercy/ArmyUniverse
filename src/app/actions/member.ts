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

/** Dismiss the level-up moment. */
export async function acknowledgeLevelUp() {
  if (!isSupabaseConfigured()) return;
  const supabase = await createClient();
  await supabase.rpc("ack_level_up");
  refresh();
}
