import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { fieldSize, roundName } from "@/lib/song-wars";
import { levelName } from "@/lib/trivia";
import { ImageCleanup } from "./cleanup";

export const metadata: Metadata = { title: "Schedule" };

const DAYS = 30;
const addDays = (iso: string, n: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 86_400_000).toISOString().slice(0, 10);
const watDay = (ts: string) => new Date(new Date(ts).getTime() + 3600_000).toISOString().slice(0, 10);
const watTime = (ts: string) => new Date(ts).toLocaleTimeString("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit" });
const fmt = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

type Item = { kind: "trivia" | "song_wars" | "poll"; title: string; detail: string; href: string; status: string };

export default function SchedulePage() {
  return (
    <div className="flex flex-col gap-6 max-w-[1100px]">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-muted">Content</span>
        <h1 className="display text-[34px] sm:text-[40px] leading-none">Schedule</h1>
        <p className="text-[15px] text-muted max-w-[64ch]">
          Every daily quiz, Song Wars round and poll for the next {DAYS} days, so you can spot gaps and clashes. Edit each item in its own
          screen.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
        <Agenda />
      </Suspense>
      <ImageCleanup />
    </div>
  );
}

async function Agenda() {
  const supabase = await createClient();
  const { data: todayDay } = await supabase.rpc("community_day");
  const today = String(todayDay);
  const end = addDays(today, DAYS);
  const [{ data: sets }, { data: tournaments }, { data: polls }] = await Promise.all([
    supabase.from("trivia_daily_sets").select("community_day, difficulty, source, paused").gte("community_day", today).lt("community_day", end),
    supabase.from("tournaments").select("id, title, status, rounds, tournament_rounds(round_no, opens_at, closes_at, status, held)").in("status", ["scheduled", "live", "paused"]),
    supabase.from("polls").select("id, title, status, opens_at, closes_at").eq("kind", "standard").in("status", ["scheduled", "live", "paused"]),
  ]);

  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i));
  const byDay = new Map<string, Item[]>(days.map((d) => [d, []]));
  const flags = new Map<string, string[]>(days.map((d) => [d, []]));
  const push = (day: string, item: Item) => byDay.get(day)?.push(item);

  // Trivia: scheduled vs auto per level.
  for (const d of days) {
    const daySets = (sets ?? []).filter((s) => s.community_day === d);
    const scheduled = daySets.filter((s) => s.source === "scheduled").map((s) => levelName(s.difficulty));
    const paused = daySets.some((s) => s.paused);
    push(d, {
      kind: "trivia",
      title: "Daily quiz",
      detail: scheduled.length === 3 ? "All 3 levels scheduled" : scheduled.length ? `Scheduled: ${scheduled.join(", ")} · rest Auto` : "Auto-draw (nothing scheduled)",
      href: "/admin/trivia/schedule",
      status: paused ? "paused" : scheduled.length ? "scheduled" : "auto",
    });
    if (!scheduled.length && d > today) flags.get(d)!.push("No quiz scheduled: it will auto-draw");
  }

  // Song Wars: each round open → close.
  type Round = { round_no: number; opens_at: string; closes_at: string; status: string; held: boolean };
  const liveWindows: { day: string; title: string }[] = [];
  for (const t of tournaments ?? []) {
    const size = 2 ** t.rounds;
    for (const r of (t.tournament_rounds as Round[]) ?? []) {
      if (r.status === "closed") continue;
      const heldBack = r.held;
      const open = heldBack ? null : watDay(r.opens_at);
      const close = watDay(r.closes_at);
      const label = roundName(fieldSize(size, r.round_no));
      if (open && byDay.has(open)) push(open, { kind: "song_wars", title: `${t.title} · ${label} opens`, detail: watTime(r.opens_at), href: `/admin/song-wars/${t.id}/live`, status: r.status === "live" ? "live" : "scheduled" });
      if (byDay.has(close) && !heldBack) push(close, { kind: "song_wars", title: `${t.title} · ${label} closes`, detail: watTime(r.closes_at), href: `/admin/song-wars/${t.id}/live`, status: t.status });
      if (heldBack) push(today, { kind: "song_wars", title: `${t.title} · ${label}`, detail: "Waiting for an admin to start it", href: `/admin/song-wars/${t.id}/live`, status: "waiting" });
      for (const d of days) {
        if (open && d >= open && d <= close) liveWindows.push({ day: d, title: t.title });
      }
    }
  }
  for (const d of days) {
    const titles = new Set(liveWindows.filter((w) => w.day === d).map((w) => w.title));
    if (titles.size > 1) flags.get(d)!.push(`${titles.size} Song Wars tournaments overlap`);
  }

  // Polls: opens + closes.
  for (const p of polls ?? []) {
    if (p.status === "scheduled" && p.opens_at && byDay.has(watDay(p.opens_at))) {
      push(watDay(p.opens_at), { kind: "poll", title: `${p.title} · opens`, detail: watTime(p.opens_at), href: "/admin/polls", status: "scheduled" });
    }
    const close = watDay(p.closes_at);
    if (byDay.has(close)) push(close, { kind: "poll", title: `${p.title} · closes`, detail: watTime(p.closes_at), href: "/admin/polls", status: p.status });
  }
  for (const d of days) {
    const closing = (byDay.get(d) ?? []).filter((i) => i.kind === "poll" && i.title.endsWith("closes")).length;
    if (closing > 1) flags.get(d)!.push(`${closing} polls close the same day`);
  }

  const KIND: Record<Item["kind"], { label: string; cls: string }> = {
    trivia: { label: "TRIVIA", cls: "bg-rose text-night" },
    song_wars: { label: "SONG WARS", cls: "bg-paper text-night" },
    poll: { label: "POLL", cls: "bg-blue text-night" },
  };
  const totalFlags = [...flags.values()].reduce((n, f) => n + f.filter((x) => !x.startsWith("No quiz")).length, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2 text-[13px]">
        {Object.values(KIND).map((k) => (
          <span key={k.label} className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold ${k.cls}`}>{k.label}</span>
        ))}
        <span className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold ${totalFlags ? "bg-err-bg text-rose" : "bg-ok-bg text-blue"}`}>
          {totalFlags ? `${totalFlags} CLASH${totalFlags === 1 ? "" : "ES"}` : "NO CLASHES"}
        </span>
      </div>
      <ol className="flex flex-col gap-2">
        {days.map((d) => {
          const items = byDay.get(d) ?? [];
          const f = flags.get(d) ?? [];
          return (
            <li key={d} className="rounded-2xl border border-line bg-surface p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2 sm:gap-4">
              <span className="flex sm:flex-col gap-2 sm:gap-0.5 items-baseline">
                <span className="text-[15px] font-semibold">{fmt(d)}</span>
                {d === today && <span className="font-mono text-[11px] text-lavender">TODAY</span>}
              </span>
              <div className="flex flex-col gap-1.5">
                {items.map((it, i) => (
                  <Link key={i} href={it.href} className="flex flex-wrap items-center gap-2 no-underline rounded-lg px-2 py-1.5 hover:bg-raised">
                    <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold ${KIND[it.kind].cls}`}>{KIND[it.kind].label}</span>
                    <span className="text-[14px] font-semibold">{it.title}</span>
                    <span className="text-[13px] text-muted">{it.detail}</span>
                    <span className="font-mono text-[10px] uppercase text-faint">{it.status}</span>
                  </Link>
                ))}
                {f.map((x) => (
                  <span key={x} className={`text-[12px] px-2 ${x.startsWith("No quiz") ? "text-faint" : "text-rose font-semibold"}`}>⚑ {x}</span>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
