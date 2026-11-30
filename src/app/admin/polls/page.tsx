import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { AdminPoll } from "@/lib/polls";
import { AdminPolls } from "./admin-polls";

export const metadata: Metadata = { title: "Polls" };

export default function AdminPollsPage() {
  return (
    <div className="flex flex-col gap-6 max-w-[1200px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">Community</span>
          <h1 className="display text-[34px] sm:text-[40px] leading-none">Polls</h1>
          <p className="text-[15px] text-muted max-w-[62ch]">
            Raise topics for ARMY to vote on. Totals on this page are never shown to members, and no one can see an individual’s choice.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-warn-bg text-lavender text-[13px] font-semibold">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          Admin-only view
        </span>
      </div>
      <Suspense fallback={<div className="h-96 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
        <Data />
      </Suspense>
    </div>
  );
}

async function Data() {
  const supabase = await createClient();
  const [{ data: polls }, { data: categories }] = await Promise.all([
    supabase.rpc("admin_polls_overview"),
    supabase.from("categories").select("id, name").eq("is_archived", false).order("sort_order"),
  ]);
  return <AdminPolls polls={(polls ?? []) as AdminPoll[]} categories={categories ?? []} />;
}
