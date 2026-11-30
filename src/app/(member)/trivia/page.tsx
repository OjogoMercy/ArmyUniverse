import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/dal";
import type { TriviaToday } from "@/lib/trivia";
import { TriviaGame } from "./trivia-game";

export const metadata: Metadata = { title: "Daily Trivia" };

export default function TriviaPage() {
  return (
    <main className="relative isolate mx-auto max-w-[1280px] px-4 sm:px-8 pt-8 sm:pt-12 pb-16 flex flex-col gap-6">
      <div className="mood mood-trivia" aria-hidden />
      <h1 className="flex flex-col gap-2">
        <span className="display text-[clamp(52px,12vw,140px)] leading-[0.85] tracking-[-0.06em]">ARMY <span className="text-blue">TRIVIA</span></span>
        <span className="serif-i text-[clamp(20px,2.6vw,32px)] text-muted">five questions a day. one bead each time you play.</span>
      </h1>
      <Suspense fallback={<div className="h-[480px] rounded-[28px] bg-surface animate-pulse" aria-busy="true" aria-label="Loading trivia" />}>
        <Game />
      </Suspense>
    </main>
  );
}

async function Game() {
  await requireMember();
  const supabase = await createClient();
  const { data } = await supabase.rpc("trivia_today");
  return <TriviaGame today={data as TriviaToday} />;
}
