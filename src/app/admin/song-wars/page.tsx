import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { formatWat } from "@/lib/song-wars";
import { RowActions } from "./row-actions";

export const metadata: Metadata = { title: "Song Wars" };

const STATUS: Record<string, string> = {
  draft: "bg-raised text-muted",
  scheduled: "bg-warn-bg text-lavender",
  live: "bg-ok-bg text-blue",
  paused: "bg-warn-bg text-lavender",
  closed: "bg-raised text-ink",
  archived: "bg-night text-faint border border-line",
};

export default function SongWarsAdminPage() {
  return (
    <div className="flex flex-col gap-6 max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">Song Wars</span>
          <h1 className="display text-[34px] sm:text-[40px] leading-none">Tournaments</h1>
          <p className="text-[15px] text-muted">Build brackets, schedule rounds and run them live.</p>
        </div>
        <Link href="/admin/song-wars/new" className="inline-flex items-center min-h-12 px-6 rounded-full bg-lavender text-night font-semibold no-underline">
          + New tournament
        </Link>
      </div>
      <Suspense fallback={<div className="h-64 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
        <TournamentList />
      </Suspense>
    </div>
  );
}

async function TournamentList() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tournaments")
    .select("id, title, status, rounds, round_hours, starts_at, current_round, tournament_songs(count)")
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  if (!rows.length) {
    return (
      <p className="rounded-2xl border border-dashed border-line-3 p-10 text-center text-muted">
        No tournaments yet. Create the first one.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((t) => {
        const size = 2 ** t.rounds;
        const songCount = (t.tournament_songs as unknown as { count: number }[])[0]?.count ?? 0;
        const href = t.status === "draft" ? `/admin/song-wars/${t.id}` : `/admin/song-wars/${t.id}/live`;
        return (
          <li
            key={t.id}
            className={`rounded-2xl border border-line p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${t.status === "archived" ? "bg-night opacity-70" : "bg-surface"}`}
          >
            <Link href={href} className="flex-1 min-w-0 flex flex-col gap-1 no-underline">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[17px] font-semibold">{t.title}</span>
                <span className={`font-mono text-[11px] tracking-[0.08em] uppercase px-2 py-0.5 rounded-full ${STATUS[t.status]}`}>{t.status}</span>
              </span>
              <span className="text-[14px] text-muted">
                {size}-song bracket · {songCount} songs · {t.round_hours}h rounds
                {t.starts_at ? ` · starts ${formatWat(t.starts_at)}` : ""}
                {t.status === "live" || t.status === "paused" ? ` · round ${t.current_round} of ${t.rounds}` : ""}
              </span>
            </Link>
            <RowActions id={t.id} status={t.status} href={href} />
          </li>
        );
      })}
    </ul>
  );
}
