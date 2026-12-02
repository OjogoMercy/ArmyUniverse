import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/dal";
import type { MemberPoll } from "@/lib/polls";
import { Ballots } from "./ballots";
import { FanZone } from "@/components/landing/fan-zone";
import { StickColourProvider } from "@/components/landing/stick-colour";

export const metadata: Metadata = { title: "Polls" };

export default function PollsPage() {
  return (
    <main className="relative isolate mx-auto max-w-[1280px] px-4 sm:px-8 pt-8 sm:pt-12 pb-16 flex flex-col gap-6">
      <div className="mood mood-community" aria-hidden />
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="flex flex-col gap-3">
          <h1 className="flex flex-col gap-2">
            <span className="display text-[clamp(52px,12vw,140px)] leading-[0.85] tracking-[-0.06em]">THE BALLOT</span>
            <span className="serif-i text-[clamp(20px,2.6vw,32px)] text-muted">the admins asked. your light decides.</span>
          </h1>
          <a href="#fanzone" className="self-start inline-flex items-center gap-2 min-h-10 px-4 rounded-full border border-rose/40 bg-rose/10 text-rose no-underline font-mono text-[12px] font-semibold tracking-[0.06em]">
            ♥ FAN ZONE: LIGHT UP OT7 · SEND BORAHAE ↓
          </a>
        </div>
        <div className="flex items-start gap-3 max-w-[420px] rounded-2xl surface-community p-4 shadow-[0_12px_32px_rgb(242_139_197/0.15)]">
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden fill="none" stroke="#B83C82" strokeWidth="1.6" className="shrink-0">
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
          <p className="text-[14px] leading-relaxed">
            <strong>Every ballot is sealed.</strong> Only Army Universe admins can open the totals, and no one can see what you picked.
            You’ll only ever see that your vote counted.
          </p>
        </div>
      </div>
      <Suspense fallback={<div className="h-[460px] rounded-[28px] bg-surface animate-pulse" aria-busy="true" aria-label="Loading ballots" />}>
        <Board />
      </Suspense>

      {/* FAN ZONE (merged into Polls to keep the tab bar short) */}
      <section id="fanzone" aria-label="Fan Zone" className="scroll-mt-24 flex flex-col gap-5 pt-10">
        <h2 className="display text-[clamp(40px,5.4vw,72px)] tracking-[-0.045em] leading-[0.95]">
          Fan <span className="serif-i text-rose">zone</span>
        </h2>
        <Suspense fallback={<div className="h-[420px] rounded-[28px] bg-surface animate-pulse" aria-busy="true" aria-label="Loading the Fan Zone" />}>
          <SavedFanZone />
        </Suspense>
        <p className="text-[14px] text-muted">
          Every Borahae counts toward the <strong className="text-ink">Borahae Bringer</strong> charm (100 sends). Lighting all seven stars earns{" "}
          <strong className="text-ink">OT7 Keeper</strong>.
        </p>
      </section>
    </main>
  );
}

async function SavedFanZone() {
  await requireMember();
  const supabase = await createClient();
  const { data } = await supabase.rpc("fan_zone_state");
  const s = data as { borahae_total: number; ot7_done: boolean } | null;
  return (
    <StickColourProvider>
      <FanZone saved={{ borahaeTotal: s?.borahae_total ?? 0, ot7Done: Boolean(s?.ot7_done) }} />
    </StickColourProvider>
  );
}

async function Board() {
  const me = await requireMember();
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.rpc("polls_board");
  return <Ballots polls={(data ?? []) as MemberPoll[]} nickname={me.nickname} now={new Date().toISOString()} />;
}
