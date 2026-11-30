"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { AttemptView } from "@/lib/trivia";

export type TriviaResult = { ok: true; view: AttemptView } | { ok: false; error: string };

function friendly(message: string) {
  return /paused|Log in|Not enough|finished|Answer the question/i.test(message)
    ? message
    : "Something went wrong. Check your connection and try again.";
}

export async function startTrivia(difficulty: number): Promise<TriviaResult> {
  if (![1, 2, 3].includes(difficulty)) return { ok: false, error: "Unknown level." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("trivia_start", { p_difficulty: difficulty });
  if (error) return { ok: false, error: friendly(error.message) };
  return { ok: true, view: data as AttemptView };
}

/** `pick` is null when the timer ran out. */
export async function answerTrivia(attemptId: string, pick: number | null): Promise<TriviaResult> {
  if (!z.uuid().safeParse(attemptId).success || (pick !== null && ![0, 1, 2, 3].includes(pick))) {
    return { ok: false, error: "That answer didn't look right." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("trivia_answer", { p_attempt: attemptId, p_pick: pick });
  if (error) return { ok: false, error: friendly(error.message) };
  return { ok: true, view: data as AttemptView };
}

export async function nextTrivia(attemptId: string): Promise<TriviaResult> {
  if (!z.uuid().safeParse(attemptId).success) return { ok: false, error: "Unknown set." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("trivia_next", { p_attempt: attemptId });
  if (error) return { ok: false, error: friendly(error.message) };
  const view = data as AttemptView;
  if (view.finished) refresh(); // Stardust, streak and chart changed
  return { ok: true, view };
}
