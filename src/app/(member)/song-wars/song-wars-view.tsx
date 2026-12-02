"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type MouseEvent } from "react";
import { castSongVote } from "@/app/actions/song-wars";
import { Lightstick } from "@/components/art";
import { Marquee } from "@/components/chrome";
import { publicImageUrl } from "@/lib/images";
import {
  fieldSize,
  initials,
  roundName,
  roundShort,
  tileColour,
  type SwBoard,
  type SwMatch,
  type SwSong,
} from "@/lib/song-wars";
import { BracketLinks, Confetti, CountUp, VoteBurst, type BurstSpec } from "./song-wars-fx";
import { celebrateStardust } from "@/lib/stardust";

const CORNERS = [
  { name: "ROSE CORNER", bg: "bg-rose", ink: "#B69AFF", tilt: "sm:-rotate-2", enter: "vs-in-left", glow: "rgb(242 139 197 / 0.75)", burst: ["#F28BC5", "#F5F0FF", "#B69AFF", "#FFD27A"] },
  { name: "BLUE CORNER", bg: "bg-blue", ink: "#F28BC5", tilt: "sm:rotate-2", enter: "vs-in-right", glow: "rgb(114 184 255 / 0.75)", burst: ["#72B8FF", "#F5F0FF", "#B69AFF", "#DCCBFF"] },
];

export function SongWarsView({ board, signedIn }: { board: SwBoard | null; signedIn: boolean }) {
  if (!board) return <EmptyState />;
  return <Tournament board={board} signedIn={signedIn} />;
}

function EmptyState() {
  return (
    <main className="relative isolate mx-auto max-w-[1280px] px-4 sm:px-8 py-10 sm:py-16 flex flex-col gap-8">
      <div className="mood mood-wars" aria-hidden />
      <h1 className="flex flex-col gap-2">
        <span className="display text-[clamp(56px,13vw,150px)] leading-[0.85] tracking-[-0.06em]">SONG WARS</span>
        <span className="serif-i text-[clamp(22px,3vw,34px)] text-muted">two songs, one ARMY favourite</span>
      </h1>
      <div className="bg-[linear-gradient(140deg,#F8C6E2,#F5F0FF_50%,#C4E1FF)] text-night rounded-[22px] p-6 sm:p-8 max-w-[600px] flex flex-col gap-3 -rotate-1 shadow-[0_18px_44px_rgb(12_10_30/0.4)]">
        <span className="eyebrow">ADMIT ONE · NEXT SEASON</span>
        <p className="text-[17px] leading-relaxed">
          No bracket is running right now. The admins are picking the songs. Check back soon and bring your light.
        </p>
      </div>
    </main>
  );
}

/** Keeps the countdown in step with the server clock. */
function useCountdown(target: string | null, serverNow: string) {
  const [now, setNow] = useState(() => new Date(serverNow).getTime());
  useEffect(() => {
    // Offset between this device's clock and the server's.
    const skew = Date.now() - new Date(serverNow).getTime();
    const iv = setInterval(() => setNow(Date.now() - skew), 1000);
    return () => clearInterval(iv);
  }, [serverNow]);
  if (!target) return null;
  const ms = Math.max(0, new Date(target).getTime() - now);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? { text: `${pad(d)}:${pad(h)}:${pad(m)}`, unit: "D · H · M", ms } : { text: `${pad(h)}:${pad(m)}:${pad(s)}`, unit: "H · M · S", ms };
}

function Tournament({ board, signedIn }: { board: SwBoard; signedIn: boolean }) {
  const t = board.tournament;
  const songs = useMemo(() => new Map(board.songs.map((s) => [s.id, s])), [board.songs]);
  const songIndex = useMemo(() => new Map(board.songs.map((s, i) => [s.id, i])), [board.songs]);
  const cur = board.rounds.find((r) => r.round_no === t.current_round) ?? null;
  const next = board.rounds.find((r) => r.round_no === t.current_round + 1) ?? null;
  // The phase comes from the database; this page only renders it.
  const votingOpen = t.phase === "voting" && Boolean(cur);
  const waitingForNext = (t.phase === "between_rounds" || t.phase === "awaiting_admin") && Boolean(next);
  const nextHeld = t.phase === "awaiting_admin";
  const faceRound = votingOpen ? cur!.round_no : t.phase === "scheduled" ? 1 : null;
  const roundMatches = faceRound ? board.matches.filter((m) => m.round_no === faceRound) : [];

  const countdownTarget =
    t.phase === "scheduled" ? board.rounds[0]?.opens_at ?? null : votingOpen ? cur!.closes_at : waitingForNext && !nextHeld ? next!.opens_at : null;
  const countdown = useCountdown(countdownTarget, board.server_now);
  const countdownLabel = t.phase === "scheduled" ? "VOTING OPENS IN" : votingOpen ? "ROUND CLOSES IN" : "NEXT ROUND IN";

  const champion =
    t.status === "closed" ? songs.get(board.matches.find((m) => m.round_no === t.rounds)?.winner ?? "") ?? null : null;

  return (
    <main className="relative isolate flex flex-col">
      <div className="mood mood-wars" aria-hidden />
      {/* POSTER HEAD */}
      <section className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 pt-8 sm:pt-12 pb-6 flex flex-col gap-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <h1 className="flex flex-col gap-2 min-w-0">
            <span className="display text-[clamp(56px,13vw,150px)] leading-[0.85] tracking-[-0.06em]">SONG WARS</span>
            <span className="serif-i text-[clamp(20px,2.6vw,32px)] text-muted">
              {t.title.toLowerCase()} · {t.size} songs, one ARMY favourite
            </span>
          </h1>
          {countdown && t.status !== "paused" && (
            <div className="flex flex-col items-start lg:items-end gap-1" role="timer" aria-label={`${countdownLabel.toLowerCase()} ${countdown.text}`}>
              <span className="eyebrow text-muted">{countdownLabel}</span>
              <span className="display text-[44px] sm:text-[56px] leading-none tabular-nums bg-[linear-gradient(90deg,#F28BC5,#72B8FF)] bg-clip-text text-transparent">{countdown.text}</span>
              <span className="font-mono text-[11px] tracking-[0.14em] text-faint">{countdown.unit}</span>
            </div>
          )}
        </div>
        <ol aria-label="Tournament rounds" className="flex gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
          {board.rounds.map((r) => {
            const field = fieldSize(t.size, r.round_no);
            const live = r.status === "live" && t.status === "live";
            const state = r.status === "closed" ? "DONE" : live ? "LIVE" : t.status === "paused" && r.status === "live" ? "PAUSED" : r.held ? "SOON" : new Date(r.opens_at).toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", day: "numeric", month: "short" }).toUpperCase();
            return (
              <li key={r.round_no} className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full border font-mono text-[12px] font-semibold tracking-[0.06em] ${live ? "border-rose bg-rose/10 text-ink" : r.status === "closed" ? "border-line text-muted" : "border-line text-faint"}`}>
                <span className={`w-2 h-2 rounded-full ${live ? "bg-rose au-twinkle" : r.status === "closed" ? "bg-muted" : "border border-line-3"}`} aria-hidden />
                {roundShort(field)} <span className="opacity-70">{state}</span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* STATE BANNERS */}
      {t.status === "paused" && (
        <Banner eyebrow="BACK SOON" text="Voting is paused for a moment. The round clock is frozen, so you won't lose any time." />
      )}
      {waitingForNext && (
        <Banner
          eyebrow={`${roundName(fieldSize(t.size, cur!.round_no)).toUpperCase()} CLOSED`}
          text={nextHeld ? `Winners are in. The ${roundName(fieldSize(t.size, next!.round_no))} opens soon.` : `Winners are in. The ${roundName(fieldSize(t.size, next!.round_no))} opens when the countdown hits zero.`}
        />
      )}
      {champion && <ChampionCard song={champion} index={songIndex.get(champion.id) ?? 0} title={t.title} />}

      {/* FACE-OFF */}
      {roundMatches.length > 0 && (
        <FaceOff
          key={faceRound}
          matches={roundMatches}
          songs={songs}
          songIndex={songIndex}
          roundLabel={roundName(fieldSize(t.size, faceRound!))}
          votingOpen={votingOpen}
          preview={t.status === "scheduled"}
          signedIn={signedIn}
          showPct={t.show_live_pct}
        />
      )}

      <div className="my-6">
        <Marquee text={board.songs.slice(0, 16).map((s) => s.title.toUpperCase()).join(" ✦ ") + " ✦"} />
      </div>

      <BracketSection board={board} songs={songs} />
    </main>
  );
}

function Banner({ eyebrow, text }: { eyebrow: string; text: string }) {
  return (
    <section className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 pb-6" role="status">
      <div className="rounded-[22px] surface-wars border border-blue/30 p-5 flex flex-col gap-1">
        <span className="eyebrow text-blue">{eyebrow}</span>
        <span className="text-[16px]">{text}</span>
      </div>
    </section>
  );
}

function Artwork({ song, index, size, className = "" }: { song: SwSong; index: number; size: number; className?: string }) {
  const url = publicImageUrl("content-images", song.artwork_path);
  if (url)
    return (
      <Image src={url} alt={song.artwork_alt || `${song.title} artwork`} width={size} height={size} className={`rounded-xl object-cover shrink-0 ${className}`} style={{ width: size, height: size }} />
    );
  return (
    <span
      className={`rounded-xl flex items-center justify-center display text-ink shrink-0 ${className}`}
      style={{ width: size, height: size, background: tileColour(index), fontSize: size * 0.32 }}
      aria-hidden
    >
      {initials(song.title)}
    </span>
  );
}

function ChampionCard({ song, index, title }: { song: SwSong; index: number; title: string }) {
  return (
    <section className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-8 pb-6" aria-label="Champion">
      <div className="foil rounded-[28px] p-6 sm:p-10 flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
        <span className="champ-glow shrink-0 rise">
          <Artwork song={song} index={index} size={150} />
        </span>
        <div className="flex flex-col gap-1.5 text-center sm:text-left">
          <span className="rise eyebrow text-[#8A3D9E]" style={{ "--d": "0.15s" } as CSSProperties}>
            ✦ THE UNIVERSE HAS CHOSEN ✦
          </span>
          <span className="rise display text-[48px] sm:text-[72px] leading-[0.9]" style={{ "--d": "0.3s" } as CSSProperties}>
            {song.title}
          </span>
          <span className="rise serif-i text-[20px] sm:text-[24px]" style={{ "--d": "0.45s" } as CSSProperties}>
            wins {title}
            {song.album || song.year ? ` · ${[song.album, song.year].filter(Boolean).join(" · ")}` : ""}
          </span>
        </div>
      </div>
      <Confetti />
    </section>
  );
}

function FaceOff({
  matches,
  songs,
  songIndex,
  roundLabel,
  votingOpen,
  preview,
  signedIn,
  showPct,
}: {
  matches: SwMatch[];
  songs: Map<string, SwSong>;
  songIndex: Map<string, number>;
  roundLabel: string;
  votingOpen: boolean;
  preview: boolean;
  signedIn: boolean;
  showPct: boolean;
}) {
  const firstOpen = matches.findIndex((m) => !m.my_pick);
  const [idx, setIdx] = useState(firstOpen >= 0 ? firstOpen : 0);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [burst, setBurst] = useState<BurstSpec | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const burstId = useRef(0);
  const m = matches[Math.min(idx, matches.length - 1)];
  const pick = picks[m.id] ?? m.my_pick;
  const voted = matches.filter((x) => picks[x.id] ?? x.my_pick).length;
  const pad = (n: number) => String(n).padStart(2, "0");
  const total = (m.votes_a ?? 0) + (m.votes_b ?? 0);
  const pct = (v: number | null) => (v === null || !total ? null : Math.round((v / total) * 100));

  const go = (d: number) => {
    setMsg(null);
    setIdx((i) => (i + d + matches.length) % matches.length);
  };
  const vote = (songId: string, corner: number, e: MouseEvent<HTMLButtonElement>) => {
    if (!signedIn || !votingOpen || pending) return;
    const origin = e.currentTarget;
    // Celebrate straight away (the vote is optimistic); re-picking the same song stays quiet.
    if (pick !== songId && stage.current) {
      const box = stage.current.getBoundingClientRect();
      const btn = e.currentTarget.getBoundingClientRect();
      const id = ++burstId.current;
      setBurst({ id, x: btn.left - box.left + 30, y: btn.top - box.top + btn.height / 2, colours: CORNERS[corner].burst });
      setTimeout(() => setBurst((b) => (b?.id === id ? null : b)), 1000);
    }
    const hadLocal = m.id in picks;
    const prevLocal = picks[m.id];
    setPicks((p) => ({ ...p, [m.id]: songId }));
    setMsg(null);
    start(async () => {
      const r = await castSongVote(m.id, songId);
      if (!r.ok) {
        setPicks((p) => {
          const n = { ...p };
          if (hadLocal) n[m.id] = prevLocal;
          else delete n[m.id]; // fall back to the server's pick
          return n;
        });
        setMsg({ ok: false, text: r.error ?? "Your vote didn't go through." });
      } else if (r.awarded) {
        setMsg({ ok: true, text: `+${r.awarded} Stardust for voting this round ✦` });
        celebrateStardust(r.awarded, origin);
      }
    });
  };

  const sides = [m.song_a, m.song_b].map((id) => songs.get(id)!);
  const pickName = pick ? songs.get(pick)?.title : null;

  return (
    <section aria-label="Current match" className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 flex flex-col gap-5">
      <div className="flex flex-wrap justify-between gap-2 font-mono text-[11px] sm:text-[12px] tracking-[0.1em]">
        <span>
          {roundLabel.toUpperCase()} · MATCH {pad(idx + 1)} / {pad(matches.length)}
          {signedIn && votingOpen ? ` · YOU’VE VOTED ${voted} / ${matches.length}` : ""}
        </span>
        <span className="text-muted">{preview ? "PREVIEW · VOTING OPENS SOON" : showPct ? "LIVE SCORES ON" : "LIVE SCORES SEALED UNTIL THE ROUND CLOSES"}</span>
      </div>

      <div ref={stage} key={m.id} className="relative grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-10 items-stretch">
        {sides.map((s, j) => {
          const mine = pick === s.id;
          const other = Boolean(pick) && !mine;
          const p = pct(j === 0 ? m.votes_a : m.votes_b);
          const card = (
            <div
              key={s.id}
              className={`sw-card ${CORNERS[j].enter} ${mine ? "is-picked" : ""} relative ${CORNERS[j].bg} ${CORNERS[j].tilt} text-night rounded-[24px] p-4 sm:p-6 flex flex-col gap-4 ${other ? "opacity-55" : ""}`}
              style={{ "--glow": CORNERS[j].glow } as CSSProperties}
            >
              <div className="flex justify-between font-mono text-[11px] font-semibold tracking-[0.12em]">
                <span>SEED {pad(s.seed)}</span>
                <span>{CORNERS[j].name}</span>
              </div>
              <div className="flex md:flex-col items-center md:items-start gap-4">
                <div className="sw-art relative shrink-0">
                  <Artwork song={s} index={songIndex.get(s.id) ?? 0} size={96} className="md:hidden" />
                  <Artwork song={s} index={songIndex.get(s.id) ?? 0} size={180} className="hidden md:flex" />
                  {s.year && (
                    <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-md bg-night text-ink font-mono text-[11px]">{s.year}</span>
                  )}
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="display text-[30px] sm:text-[40px] leading-[0.92] [overflow-wrap:anywhere]">{s.title}</span>
                  <span className="serif-i text-[17px] sm:text-[19px] opacity-80">{s.album || s.artist}</span>
                </div>
              </div>
              {p !== null && (
                <div className="flex items-center gap-2" aria-label={`${p}% of votes`}>
                  <div className="flex-1 h-2 rounded-full bg-night/15 overflow-hidden">
                    <span className="grow-bar block h-full bg-night rounded-full" style={{ width: `${p}%` }} />
                  </div>
                  <span className="font-mono text-[13px] font-semibold tabular-nums" aria-hidden>
                    <CountUp value={p} />%
                  </span>
                </div>
              )}
              {preview ? null : signedIn ? (
                <button
                  type="button"
                  onClick={(e) => vote(s.id, j, e)}
                  disabled={!votingOpen || pending}
                  aria-pressed={mine}
                  className="mt-auto inline-flex items-center gap-3 min-h-14 pl-1.5 pr-6 rounded-full bg-night text-ink font-semibold text-[16px] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="w-11 h-11 rounded-full bg-surface flex items-center justify-center" aria-hidden>
                    <Lightstick color={mine ? "#B69AFF" : "#F5F0FF"} width={15} glow={mine ? "strong" : "none"} />
                  </span>
                  {mine ? `Lit for ${s.title}` : "Light it up"}
                </button>
              ) : (
                <Link href="/login?next=/song-wars" className="mt-auto inline-flex items-center justify-center min-h-14 px-6 rounded-full bg-night text-ink font-semibold no-underline">
                  Log in to vote
                </Link>
              )}
              {mine && (
                <span className="absolute -top-3 right-5 px-2.5 py-1 rounded-lg bg-night text-ink font-mono text-[11px] font-semibold tracking-[0.1em] rotate-3">YOUR PICK ✦</span>
              )}
            </div>
          );
          if (j === 1) return card;
          // VS sits between the cards: centred on desktop, between the stacked cards on phones.
          return [
            card,
            <span
              key="vs"
              aria-hidden
              className="vs-badge relative z-10 justify-self-center -my-8 md:my-0 md:absolute md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 flex w-14 h-14 md:w-16 md:h-16 rounded-full bg-night border-2 border-lilac/40 shadow-[0_0_24px_rgb(242_139_197/0.45)] items-center justify-center serif-i text-[24px] md:text-[26px] text-lilac"
            >
              vs
            </span>,
          ];
        })}
        {burst && <VoteBurst key={burst.id} burst={burst} />}
      </div>

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-[14px] ${msg.ok ? "text-lavender" : "text-rose"}`}>
          {msg.text}
        </p>
      )}

      {/* Receipt / prompt + navigation (sticky on phones) */}
      <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] lg:static z-20 -mx-4 px-4 sm:mx-0 sm:px-0 py-3 lg:py-0 bg-night/95 lg:bg-transparent backdrop-blur lg:backdrop-blur-none flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {pickName && !preview ? (
          <div role="status" className="flex items-center gap-4 rounded-2xl bg-paper text-night px-4 py-2.5 min-w-0">
            <div className="flex flex-col min-w-0">
              <span className="font-mono text-[10px] tracking-[0.12em]">ADMIT ONE · VOTE RECEIPT · M{pad(idx + 1)}</span>
              <span className="text-[15px] font-semibold truncate">Your light is with {pickName}</span>
            </div>
            <span className="hidden sm:block font-mono text-[10px] leading-tight text-right border-l border-dashed border-night/40 pl-3">
              {showPct ? "LIVE" : "REVEAL WHEN"}
              <br />
              <strong>{showPct ? "SCORES ON" : "ROUND CLOSES"}</strong>
            </span>
          </div>
        ) : (
          <p className="text-[14px] text-muted">
            {preview ? "This is the opening round. Voting opens when the countdown ends." : signedIn ? "Who gets your light? You can change it until the round closes." : "Log in to give a song your light."}
          </p>
        )}
        <div className="flex gap-2 shrink-0">
          <button type="button" onClick={() => go(-1)} className="flex-1 sm:flex-none min-h-12 px-5 rounded-full border border-line-3 font-semibold cursor-pointer">
            Previous
          </button>
          <button type="button" onClick={() => go(1)} className="flex-1 sm:flex-none min-h-12 px-5 rounded-full bg-ink text-night font-semibold cursor-pointer">
            {pickName ? "Next match →" : "Skip →"}
          </button>
        </div>
      </div>
    </section>
  );
}

/** The bracket's last stop: empty until the final is decided, then glowing. */
function ChampionSlot({ song }: { song: SwSong | null }) {
  return (
    <div className="w-[170px] flex flex-col">
      <span className="font-mono text-[11px] font-semibold tracking-[0.1em] text-muted mb-2">CHAMPION</span>
      <div className="flex-1 flex flex-col justify-center">
        {song ? (
          <div className="foil rounded-xl p-3 flex flex-col gap-1">
            <span className="font-mono text-[10px] font-semibold tracking-[0.1em]">✦ WINNER</span>
            <span className="text-[14px] font-bold leading-tight">{song.title}</span>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line-2 p-3 text-[13px] text-faint">To be crowned</div>
        )}
      </div>
    </div>
  );
}

function BracketSection({ board, songs }: { board: SwBoard; songs: Map<string, SwSong> }) {
  const t = board.tournament;
  const [round, setRound] = useState(Math.max(1, t.current_round || 1));
  const rounds = board.rounds.map((r) => r.round_no);
  const matchesIn = (r: number) => board.matches.filter((m) => m.round_no === r);

  const MatchCard = ({ m, compact = false }: { m: SwMatch | null; compact?: boolean }) => {
    if (!m)
      return (
        <div className="rounded-xl border border-dashed border-line-2 p-2.5 flex flex-col gap-1 text-[13px] text-faint">
          <span>TBD</span>
          <span>TBD</span>
        </div>
      );
    return (
      <div className={`rounded-xl border bg-surface ${m.winner ? "border-line" : "border-line-2"} ${compact ? "p-2" : "p-2.5"} flex flex-col gap-1`}>
        {[m.song_a, m.song_b].map((id, j) => {
          const s = songs.get(id);
          const won = m.winner === id;
          const lost = m.winner && !won;
          const mine = m.my_pick === id;
          const v = j === 0 ? m.votes_a : m.votes_b;
          return (
            <span key={id} className={`flex items-center justify-between gap-2 rounded-md px-1.5 py-0.5 ${won ? "bk-winner bg-ink text-night font-semibold" : lost ? "text-faint line-through decoration-1" : ""}`}>
              <span className={`truncate ${compact ? "text-[12px]" : "text-[14px]"}`}>
                <span className="font-mono text-[10px] opacity-60 mr-1">{s?.seed}</span>
                {s?.title}
              </span>
              <span className="font-mono text-[11px] shrink-0">
                {mine ? "✦" : ""}
                {v !== null && m.winner ? ` ${v}` : ""}
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  const finalMatch = board.matches.find((m) => m.round_no === t.rounds);
  const champion = finalMatch?.winner ? songs.get(finalMatch.winner) ?? null : null;

  const slotsFor = (r: number) => {
    const built = matchesIn(r);
    const expected = fieldSize(t.size, r) / 2;
    return Array.from({ length: expected }, (_, k) => built.find((m) => m.slot === k) ?? null);
  };

  return (
    <section aria-label="Bracket" className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 pb-16 flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="display text-[clamp(36px,5vw,64px)] leading-[0.95]">
          The <span className="serif-i text-lavender">bracket</span>
        </h2>
      </div>

      {/* Phones/tablets: one round at a time */}
      <div className="lg:hidden flex flex-col gap-3">
        <div role="tablist" aria-label="Bracket round" className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-1">
          {rounds.map((r) => (
            <button key={r} role="tab" aria-selected={round === r} onClick={() => setRound(r)} className={`shrink-0 min-h-10 px-4 rounded-full font-mono text-[12px] font-semibold cursor-pointer ${round === r ? "bg-ink text-night" : "border border-line text-muted"}`}>
              {roundShort(fieldSize(t.size, r))}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {slotsFor(round).map((m, k) => (
            <MatchCard key={m?.id ?? `tbd-${k}`} m={m} />
          ))}
        </div>
      </div>

      {/* Desktop: the full bracket, with lines that light up as winners advance */}
      <div className="hidden lg:block overflow-x-auto pb-2">
        <div className="flex min-w-max">
          {rounds.map((r, ri) => {
            const slots = slotsFor(r);
            return (
              <div key={r} className="flex">
                <div className="w-[210px] flex flex-col">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.1em] text-muted mb-2">{roundName(fieldSize(t.size, r)).toUpperCase()}</span>
                  {/* No gap: equal-height slots keep every card centre where the lines expect it. */}
                  <div className="flex-1 flex flex-col justify-around">
                    {slots.map((m, k) => (
                      <div key={m?.id ?? `tbd-${k}`} className="py-1">
                        <MatchCard m={m} compact />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="w-9 flex flex-col">
                  <span aria-hidden className="invisible font-mono text-[11px] mb-2">·</span>
                  <div className="relative flex-1">
                    <BracketLinks decided={slots.map((m) => Boolean(m?.winner))} delay={ri * 0.3} />
                  </div>
                </div>
              </div>
            );
          })}
          <ChampionSlot song={champion} />
        </div>
      </div>
      <p className="font-mono text-[11px] tracking-[0.08em] text-faint">✦ MARKS YOUR PICK · WINNERS FILL IN WHEN EACH ROUND CLOSES · TIES GO TO THE HIGHER SEED</p>
    </section>
  );
}
