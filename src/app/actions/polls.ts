"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type CastResult = { ok: boolean; awarded?: number; error?: string };

export async function castPollVote(pollId: string, optionId: string): Promise<CastResult> {
  if (!z.uuid().safeParse(pollId).success || !z.uuid().safeParse(optionId).success) {
    return { ok: false, error: "That ballot didn't look right." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cast_poll_vote", { p_poll: pollId, p_option: optionId });
  if (error) {
    const known = /paused|closed|already sealed|isn't on this ballot|Log in/i.test(error.message);
    return { ok: false, error: known ? error.message : "Your ballot didn't go through. Try again." };
  }
  refresh();
  return { ok: true, awarded: (data as { awarded: number }).awarded };
}
