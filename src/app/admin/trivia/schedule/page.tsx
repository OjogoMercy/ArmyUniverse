import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { ScheduleManager, type DaySet, type PickQuestion } from "./schedule-manager";

export const metadata: Metadata = { title: "Daily quizzes" };

export default function SchedulePage() {
  return (
    <div className="flex flex-col gap-6 max-w-[1100px]">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-muted">Trivia</span>
        <h1 className="display text-[34px] sm:text-[40px] leading-none">Daily quizzes</h1>
        <p className="text-[15px] text-muted max-w-[64ch]">
          Pick the 5 questions for each level and day, or leave a day on Auto: it draws 5 published questions not used in the
          last 30 days. Today’s and past sets are locked.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
        <Schedule />
      </Suspense>
    </div>
  );
}

async function Schedule() {
  const supabase = await createClient();
  const { data: todayDay } = await supabase.rpc("community_day");
  const today = String(todayDay);
  const from = new Date(new Date(today + "T00:00:00Z").getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
  const [{ data: sets }, { data: questions }] = await Promise.all([
    supabase.from("trivia_daily_sets").select("community_day, difficulty, question_ids, source, paused").gte("community_day", from).order("community_day"),
    supabase.from("trivia_questions").select("id, text, difficulty, category_id").eq("status", "published").order("text"),
  ]);
  return <ScheduleManager today={today} sets={(sets ?? []) as DaySet[]} questions={(questions ?? []) as PickQuestion[]} />;
}
