"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type VoteResult = { ok: boolean; awarded?: number; error?: string };

export async function castSongVote(matchId: string, songId: string): Promise<VoteResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Not connected" };
  if (!z.uuid().safeParse(matchId).success || !z.uuid().safeParse(songId).success) {
    return { ok: false, error: "That vote didn't look right." };
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, error: "Log in to vote." };

  const { data, error } = await supabase.rpc("cast_song_vote", { p_match: matchId, p_song: songId });
  if (error) {
    const known = /paused|closed|isn't in this match|Log in/i.test(error.message);
    return { ok: false, error: known ? error.message : "Your vote didn't go through. Try again." };
  }
  refresh();
  return { ok: true, awarded: (data as { awarded: number }).awarded };
}
