"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { fieldSize, formatWat, roundName, type SwBoard, type SwStats } from "@/lib/song-wars";
import { tournamentAction, type TournamentAction } from "../../actions";
import { Switch } from "../../builder";

const ACTION_LABELS: Record<string, string> = {
  publish_live: "Published and started voting",
  publish_scheduled: "Published (scheduled)",
  save_draft: "Saved draft",
  pause: "Paused voting",
  resume: "Resumed voting",
  end_round: "Ended the round · winners revealed",
  start_next: "Started the next round",
  show_live_pct: "Showed live % to members",
  hide_live_pct: "Hid live % from members",
  unpublish: "Moved back to draft",
  archive: "Archived",
  restore: "Restored",
};

export function LiveControl({ board, stats }: { board: SwBoard; stats: SwStats }) {
  const router = useRouter();
  const t = board.tournament;
  const [pending, start] = useTransition();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [err, setErr] = useState("");
  const [sort, setSort] = useState<0 | 1 | 2>(0);
  const [hover, setHover] = useState<number | null>(null);

  // "Updates every minute"
  useEffect(() => {
    const iv = setInterval(() => router.refresh(), 60_000);
    return () => clearInterval(iv);
  }, [router]);

  const run = (a: TournamentAction) =>
    start(async () => {
      setErr("");
      const r = await tournamentAction(t.id, a);
      if (!r.ok) setErr(r.message ?? "That didn't work.");
      setConfirmEnd(false);
    });

  const songs = useMemo(() => new Map(board.songs.map((s) => [s.id, s])), [board.songs]);
  const cur = board.rounds.find((r) => r.round_no === t.current_round);
  const next = board.rounds.find((r) => r.round_no === t.current_round + 1);
  const shownRound = cur?.round_no ?? 1;
  const field = fieldSize(t.size, shownRound);
  const name = roundName(field);
  // Phase is decided by the database (sw_phase).
  const waiting = (t.phase === "awaiting_admin" || t.phase === "between_rounds") && Boolean(next);

  const pill =
    t.status === "live" && !waiting
      ? { text: "Live", cls: "bg-ok-bg text-blue" }
      : t.status === "paused"
        ? { text: "Paused", cls: "bg-warn-bg text-lavender" }
        : t.status === "scheduled"
          ? { text: "Scheduled", cls: "bg-warn-bg text-lavender" }
          : waiting
            ? { text: "Round ended", cls: "bg-raised text-ink" }
            : { text: t.status === "closed" ? "Complete" : t.status, cls: "bg-raised text-ink" };

  const sub =
    t.status === "scheduled"
      ? `Opens ${formatWat(board.rounds[0]?.opens_at ?? t.starts_at ?? board.server_now)} WAT`
      : t.status === "paused"
        ? "Paused · clock frozen"
        : waiting
          ? `${field / 2} winners ready for the ${roundName(field / 2)}`
          : t.status === "closed"
            ? "Tournament complete · champion revealed to members"
            : cur
              ? `Closes ${formatWat(cur.closes_at)} WAT · ${field / 2} ${field === 2 ? "match" : "matches"}`
              : "";

  let rows = board.matches
    .filter((m) => m.round_no === shownRound)
    .map((m) => {
      const a = m.votes_a ?? 0;
      const b = m.votes_b ?? 0;
      const tot = a + b;
      const pa = tot ? Math.round((a / tot) * 100) : 50;
      return { ...m, a, b, tot, pa, pb: 100 - pa, margin: Math.abs(pa - (100 - pa)) };
    });
  if (sort === 1) rows = rows.slice().sort((x, y) => x.margin - y.margin);
  if (sort === 2) rows = rows.slice().sort((x, y) => y.tot - x.tot);

  const peakVotes = Math.max(0, ...stats.hourly.map((h) => h.votes));
  const peak = Math.max(1, peakVotes);
  const delta = stats.prev_hour ? Math.round(((stats.last_hour - stats.prev_hour) / stats.prev_hour) * 100) : null;
  const hh = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit" });
  const first = board.matches.find((m) => m.round_no === shownRound && m.slot === 0);
  const firstA = first ? songs.get(first.song_a)?.title : "";
  const firstB = first ? songs.get(first.song_b)?.title : "";
  const memberView =
    t.status === "paused"
      ? "Back soon. Voting is paused."
      : t.status === "closed" || waiting
        ? `Winners revealed with final scores.`
        : t.show_live_pct
          ? "Live split visible on every match."
          : "Their own pick only. Scores sealed until the round closes.";

  const kpis = [
    { label: "Votes this round", value: stats.votes_round, note: `Across ${field / 2} ${field === 2 ? "match" : "matches"}` },
    { label: "Unique voters", value: stats.voters_round, note: stats.voters_round ? `Avg ${(stats.votes_round / stats.voters_round).toFixed(1)} matches each` : "No votes yet" },
    { label: "Turnout", value: `${stats.members ? Math.round((stats.voters_round / stats.members) * 100) : 0}%`, note: `of ${stats.members.toLocaleString("en-US")} members` },
    { label: "Votes in the last hour", value: stats.last_hour, note: delta === null ? "—" : `${delta >= 0 ? "+" : ""}${delta}% vs the hour before` },
  ];

  const btn = "inline-flex items-center justify-center min-h-11 px-5 rounded-full font-semibold cursor-pointer disabled:opacity-50";

  return (
    <div className="flex flex-col gap-6 max-w-[1200px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[13px] text-muted">
            <Link href="/admin/song-wars" className="no-underline hover:text-ink">Song Wars</Link> <span className="text-line-3">/</span> Live control
          </span>
          <h1 className="display text-[28px] sm:text-[38px] leading-none">{t.title}</h1>
        </div>
        <span className="text-[13px] text-muted">Updates every minute</span>
      </div>

      <section aria-label="Voting controls" className="rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col gap-3" aria-busy={pending}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full font-mono text-[12px] font-semibold uppercase ${pill.cls}`}>
              <span className={`w-2 h-2 rounded-full bg-current ${t.status === "live" && !waiting ? "au-twinkle" : ""}`} />
              {pill.text}
            </span>
            <div className="flex flex-col">
              <span className="text-[17px] font-semibold">{t.status === "scheduled" ? roundName(t.size) : name}</span>
              <span className="text-[13px] text-muted">{sub}</span>
            </div>
          </div>
          {!confirmEnd && (
            <div className="flex flex-wrap gap-2">
              {t.status === "live" && !waiting && (
                <button type="button" className={`${btn} border border-line-3`} disabled={pending} onClick={() => run("pause")}>Pause voting</button>
              )}
              {t.status === "paused" && (
                <button type="button" className={`${btn} bg-ink text-night`} disabled={pending} onClick={() => run("resume")}>Resume voting</button>
              )}
              {(t.status === "live" || t.status === "paused") && cur?.status === "live" && (
                <button type="button" className={`${btn} bg-rose text-night`} disabled={pending} onClick={() => setConfirmEnd(true)}>End round</button>
              )}
              {waiting && next && (
                <button type="button" className={`${btn} bg-lavender text-night`} disabled={pending} onClick={() => run("start_next")}>
                  Start the {roundName(field / 2)}
                </button>
              )}
              {t.status === "scheduled" && (
                <button type="button" className={`${btn} border border-line-3`} disabled={pending} onClick={() => run("unpublish")}>Back to draft</button>
              )}
              {t.status === "closed" && (
                <button type="button" className={`${btn} border border-line-3`} disabled={pending} onClick={() => run("archive")}>Archive</button>
              )}
            </div>
          )}
        </div>
        {confirmEnd && (
          <div role="alertdialog" aria-label="Confirm end round" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-err-bg border border-rose/40">
            <span className="text-[14px]">
              End the {name} now? Votes lock, winners are revealed to members, and the next round is built from the results.
            </span>
            <span className="flex gap-2 shrink-0">
              <button type="button" className={`${btn} border border-line-3`} onClick={() => setConfirmEnd(false)}>Keep voting</button>
              <button type="button" className={`${btn} bg-rose text-night`} disabled={pending} onClick={() => run("end_round")}>End round</button>
            </span>
          </div>
        )}
        {t.status === "paused" && !confirmEnd && (
          <p className="text-[14px] text-muted">Voting is paused. Members see “Back soon” on Song Wars and the round clock is frozen.</p>
        )}
        {err && <p role="alert" className="text-[14px] text-rose">{err}</p>}
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-1">
            <span className="text-[13px] text-muted">{k.label}</span>
            <span className="display text-[28px] sm:text-[34px] leading-none">{typeof k.value === "number" ? k.value.toLocaleString("en-US") : k.value}</span>
            <span className="text-[12px] text-faint">{k.note}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <section aria-label="Votes per hour" className="flex-1 min-w-0 w-full rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="text-[16px] font-semibold">Votes per hour, last 24 hours</h2>
            <span role="status" className="text-[13px] text-muted">
              {hover === null ? peakVotes ? `Peak ${peakVotes.toLocaleString("en-US")} votes · hover a bar` : "No votes yet" : `${hh(stats.hourly[hover].hour)} · ${stats.hourly[hover].votes} votes`}
            </span>
          </div>
          <div className="h-40 flex items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
            {stats.hourly.map((h, i) => (
              <button
                key={h.hour}
                type="button"
                aria-label={`${hh(h.hour)}: ${h.votes} votes`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="flex-1 h-full flex items-end cursor-default"
              >
                <span
                  className="w-full rounded-t-[3px] transition-colors"
                  style={{ height: `${Math.max(2, (h.votes / peak) * 100)}%`, background: hover === null || hover === i ? "#B69AFF" : "#5D5288" }}
                />
              </button>
            ))}
          </div>
          <div className="flex justify-between font-mono text-[11px] text-faint">
            <span>{hh(stats.hourly[0].hour)}</span>
            <span>{hh(stats.hourly[12].hour)}</span>
            <span>Now</span>
          </div>
        </section>

        <aside className="w-full lg:w-[320px] shrink-0 flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-3">
            <span className="text-[13px] font-semibold text-muted">What members see</span>
            <div className="rounded-xl bg-night border border-line p-3 flex flex-col gap-1">
              <span className="text-[14px] font-semibold">
                {firstA} <span className="serif-i text-muted">vs</span> {firstB}
              </span>
              <span className="text-[13px] text-muted">{memberView}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span id="lv-pct" className="text-[14px]">Show live % to members</span>
              <Switch on={t.show_live_pct} labelledBy="lv-pct" disabled={pending} onToggle={() => run(t.show_live_pct ? "hide_live_pct" : "show_live_pct")} />
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-muted">Control log</span>
            {stats.log.length === 0 && <span className="text-[13px] text-faint">Nothing yet.</span>}
            {stats.log.map((l, i) => (
              <div key={i} className="flex justify-between gap-3 text-[13px]">
                <span>{ACTION_LABELS[l.action] ?? l.action}{l.by ? ` · ${l.by}` : ""}</span>
                <span className="text-faint shrink-0">{formatWat(l.at)}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <section aria-label="Live matches" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[18px] font-semibold">{name} · {cur?.status === "closed" ? "final split" : "live split"}</h2>
          <div role="tablist" aria-label="Sort matches" className="flex gap-1 p-1 rounded-xl border border-line">
            {["Bracket order", "Closest", "Most votes"].map((l, i) => (
              <button key={l} type="button" role="tab" aria-selected={sort === i} onClick={() => setSort(i as 0 | 1 | 2)} className={`min-h-9 px-3 rounded-lg text-[13px] font-semibold cursor-pointer ${sort === i ? "bg-ink text-night" : "text-muted"}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-3 p-8 text-center text-muted">Matches appear once the tournament starts.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((m) => {
              const sa = songs.get(m.song_a);
              const sb = songs.get(m.song_b);
              const aLead = m.a >= m.b;
              const close = m.tot > 0 && m.margin <= 5;
              const decided = m.winner ? songs.get(m.winner)?.title : null;
              return (
                <li key={m.id} className="rounded-2xl border border-line bg-surface p-3 sm:p-4 grid grid-cols-[auto_1fr] sm:grid-cols-[32px_1fr_minmax(160px,1.2fr)_1fr_80px_130px] items-center gap-x-3 gap-y-2">
                  <span className="font-mono text-[12px] text-faint">#{m.slot + 1}</span>
                  <span className={`truncate ${aLead && m.tot ? "font-semibold" : "text-muted"}`}>{sa?.title}</span>
                  <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
                    <span className="font-mono text-[12px] w-9 text-right">{m.tot ? `${m.pa}%` : "—"}</span>
                    <div className="flex-1 h-2.5 rounded-full overflow-hidden flex bg-line-2" aria-hidden>
                      <span style={{ width: `${m.pa}%`, background: m.tot && aLead ? "#B69AFF" : "#4A4072" }} />
                      <span style={{ width: `${m.pb}%`, background: m.tot && !aLead ? "#B69AFF" : "#4A4072" }} />
                    </div>
                    <span className="font-mono text-[12px] w-9">{m.tot ? `${m.pb}%` : "—"}</span>
                  </div>
                  <span className={`col-start-2 sm:col-start-auto truncate ${!aLead && m.tot ? "font-semibold" : "text-muted"}`}>{sb?.title}</span>
                  <span className="font-mono text-[13px] text-muted">{m.tot.toLocaleString("en-US")} {m.tot === 1 ? "vote" : "votes"}</span>
                  <span className={`justify-self-start sm:justify-self-end px-2.5 py-1 rounded-full text-[12px] font-semibold ${decided ? "bg-ok-bg text-blue" : close ? "bg-err-bg text-rose" : "bg-raised text-muted"}`}>
                    {decided ? `${decided} advances` : m.tot === 0 ? "No votes yet" : close ? "Close race" : "Clear lead"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-[13px] text-faint">The lavender segment is the song currently ahead. Matches within 5 points are marked as close races. Ties go to the higher seed.</p>
      </section>
    </div>
  );
}
