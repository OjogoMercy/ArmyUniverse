import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { Question } from "@/lib/trivia";
import { QuestionBank, type QuestionStat } from "./question-bank";

export const metadata: Metadata = { title: "Question bank" };

export default function QuestionBankPage() {
  return (
    <div className="flex flex-col gap-6 max-w-[1200px]">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-muted">Trivia</span>
        <h1 className="display text-[34px] sm:text-[40px] leading-none">Question bank</h1>
        <p className="text-[15px] text-muted max-w-[64ch]">
          Questions, answers, explanations and difficulty. Each level needs at least 5 published questions; daily sets are drawn
          from here.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
        <Bank />
      </Suspense>
    </div>
  );
}

async function Bank() {
  const supabase = await createClient();
  const [{ data: questions }, { data: stats }, { data: categories }] = await Promise.all([
    supabase.from("trivia_questions").select("*").order("created_at", { ascending: false }),
    supabase.rpc("trivia_question_stats"),
    supabase.from("categories").select("id, name").in("kind", ["trivia", "both"]).eq("is_archived", false).order("sort_order"),
  ]);
  return (
    <QuestionBank
      questions={(questions ?? []) as Question[]}
      stats={(stats ?? []) as QuestionStat[]}
      categories={categories ?? []}
    />
  );
}
