"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { celebrateStardust } from "@/lib/stardust";
import { castPollVote } from "@/app/actions/polls";
import { Lightstick } from "@/components/art";
import { publicImageUrl } from "@/lib/images";
import { closesIn, type MemberPoll } from "@/lib/polls";

const pad = (n: number) => String(n).padStart(2, "0");

export function Ballots({ polls, nickname, now }: { polls: MemberPoll[]; nickname: string; now: string }) {
  const open = polls.filter((p) => p.status !== "closed");
  const [activeId, setActiveId] = useState<string | null>(() => (open.find((p) => !p.voted) ?? polls[0])?.id ?? null);
  const [sealedNow, setSealedNow] = useState<Record<string, boolean>>({});
  const active = polls.find((p) => p.id === activeId) ?? null;
  const voted = (p: MemberPoll) => p.voted || Boolean(sealedNow[p.id]);
  const votedCount = open.filter(voted).length;

  if (polls.length === 0) {
    return (
      <div className="bg-blue text-night rounded-[22px] p-6 sm:p-8 max-w-[600px] flex flex-col gap-3 -rotate-1">
        <span className="eyebrow">BALLOT BOX · EMPTY</span>
        <p className="text-[17px] leading-relaxed">No ballots are open right now. When the admins raise a new topic, it lands here.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Envelopes: a scrollable row on phones, a column on desktop */}
      <div className="w-full lg:w-[340px] shrink-0 flex flex-col gap-4">
        <span className="eyebrow text-muted">
          {open.length} OPEN {open.length === 1 ? "BALLOT" : "BALLOTS"}
        </span>
        <div className="flex lg:flex-col gap-3 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0 pb-1 snap-x">
          {polls.map((p, i) => {
            const cur = p.id === activeId;
            const status = p.status === "closed" ? `RESULT · ${p.announced?.toUpperCase()}` : voted(p) ? "SEALED ✦" : p.status === "paused" ? "PAUSED" : `CLOSES ${closesIn(p.closes_at, now)}`;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveId(p.id)}
                aria-current={cur ? "true" : undefined}
                className={`snap-start shrink-0 w-[260px] lg:w-full text-left rounded-2xl border-2 p-4 flex flex-col gap-2 cursor-pointer ${cur ? "bg-paper text-night border-paper" : "bg-surface border-line"} ${cur ? "" : ["-rotate-1", "rotate-1", "-rotate-[0.5deg]"][i % 3]}`}
              >
                <span className="flex justify-between gap-2 font-mono text-[11px] font-semibold tracking-[0.08em]">
                  <span>BALLOT {pad(i + 1)}</span>
                  <span className={cur ? "" : voted(p) ? "text-lavender" : "text-muted"}>{status}</span>
                </span>
                <span className="text-[15px] font-semibold leading-snug line-clamp-2">{p.title}</span>
              </button>
            );
          })}
        </div>
        <div className="hidden lg:flex flex-col gap-1 rounded-2xl border border-line bg-surface p-4">
          <span className="eyebrow text-muted">SIGNED AS</span>
          <span className="display text-[22px]">{nickname}</span>
          <Link href="/me" className="text-[13px] text-muted">Change it on your ARMY ID →</Link>
        </div>
        {open.length > 0 && (
          <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-3">
            <div className="flex justify-between font-mono text-[12px] font-semibold tracking-[0.08em]">
              <span>MISSION · PURPLE OCEAN</span>
              <span className="text-lavender">{votedCount}/{open.length}</span>
            </div>
            <div className="flex gap-2" aria-hidden>
              {open.map((p) => (
                <Lightstick key={p.id} color={voted(p) ? "#F5F0FF" : "#393160"} width={14} glow={voted(p) ? "soft" : "none"} />
              ))}
            </div>
            <span className="text-[13px] text-muted">
              {votedCount === open.length ? "Every ballot sealed. Purple Ocean charm earned ✦" : "Seal every open ballot to earn the Purple Ocean charm."}
            </span>
          </div>
        )}
      </div>

      <section aria-label="Active ballot" className="flex-1 min-w-0 w-full">
        {active && (
          <BallotPaper
            key={active.id}
            poll={active}
            no={polls.indexOf(active) + 1}
            nickname={nickname}
            now={now}
            sealed={voted(active)}
            onSealed={() => setSealedNow((s) => ({ ...s, [active.id]: true }))}
            next={() => {
              const n = open.find((p) => p.id !== active.id && !voted(p));
              if (n) setActiveId(n.id);
            }}
            hasNext={open.some((p) => p.id !== active.id && !voted(p))}
          />
        )}
      </section>
    </div>
  );
}

function BallotPaper({
  poll,
  no,
  nickname,
  now,
  sealed,
  onSealed,
  next,
  hasNext,
}: {
  poll: MemberPoll;
  no: number;
  nickname: string;
  now: string;
  sealed: boolean;
  onSealed: () => void;
  next: () => void;
  hasNext: boolean;
}) {
  const [pick, setPick] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const sealBtn = useRef<HTMLButtonElement>(null);
  const cover = publicImageUrl("content-images", poll.cover_image_path);

  const cast = () => {
    if (!pick) return;
    start(async () => {
      setMsg(null);
      const r = await castPollVote(poll.id, pick);
      if (!r.ok) return setMsg({ ok: false, text: r.error ?? "Your ballot didn't go through." });
      setMsg(r.awarded ? { ok: true, text: `+${r.awarded} Stardust ✦` } : null);
      celebrateStardust(r.awarded ?? 0, sealBtn.current);
      onSealed();
    });
  };

  if (poll.status === "closed") {
    return (
      <div className="rounded-[28px] bg-[linear-gradient(140deg,#F28BC5,#F8C6E2_55%,#DCCBFF)] text-night p-6 sm:p-8 flex flex-col gap-3 shadow-[0_18px_44px_rgb(242_139_197/0.25)]" role="status">
        <span className="eyebrow">BALLOT {pad(no)} · THE UNIVERSE DECIDED</span>
        <h2 className="display text-[30px] sm:text-[40px] leading-[1]">{poll.title}</h2>
        <span className="display text-[44px] sm:text-[60px] leading-none">{poll.announced}</span>
        {poll.voted && <span className="text-[14px]">Your sealed vote was part of this.</span>}
      </div>
    );
  }

  if (sealed) {
    return (
      <div className="rounded-[28px] bg-surface border border-line p-6 sm:p-10 flex flex-col items-start gap-4" role="status">
        <div className="relative" aria-hidden>
          <svg viewBox="0 0 120 80" width="120" height="80">
            <rect x="4" y="12" width="112" height="64" rx="8" fill="#F5F0FF" />
            <path d="M4 18l56 36 56-36" fill="none" stroke="#17152E" strokeWidth="2" />
            <circle cx="60" cy="50" r="13" fill="#B69AFF" />
            <path d="M60 42l2.2 5.8 5.8 2.2-5.8 2.2L60 58l-2.2-5.8-5.8-2.2 5.8-2.2z" fill="#17152E" />
          </svg>
        </div>
        <h2 className="display text-[32px] sm:text-[44px] leading-[1]">
          Sealed and sent, <span className="serif-i text-lavender">{nickname}</span>
        </h2>
        <p className="text-[16px] text-muted max-w-[56ch]">
          Your ballot for “{poll.title}” is in. Only the admins can open the envelope. Watch the announcements to see what the
          Universe decided.
        </p>
        {msg?.ok && <p className="text-[15px] text-lavender font-semibold">{msg.text}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={next} disabled={!hasNext} className="min-h-12 px-6 rounded-full bg-ink text-night font-semibold cursor-pointer disabled:opacity-50">
            {hasNext ? "Next ballot →" : "All ballots sealed"}
          </button>
          <Link href="/song-wars" className="inline-flex items-center min-h-12 px-6 rounded-full border border-line-3 font-semibold no-underline">
            Go to Song Wars
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="au-paper relative rounded-lg bg-paper text-night p-5 sm:p-8 flex flex-col gap-5 shadow-[0_30px_60px_rgba(0,0,0,.35)]">
      <span aria-hidden className="absolute -top-3 left-10 w-[110px] h-[24px] bg-blue/70 -rotate-3" />
      <div className="flex flex-wrap justify-between gap-2 font-mono text-[11px] font-semibold tracking-[0.1em] pb-3 border-b-2 border-night">
        <span>BALLOT {pad(no)}{poll.raised_by ? ` · RAISED BY ${poll.raised_by.toUpperCase()}` : ""}</span>
        <span>{poll.status === "paused" ? "PAUSED" : `CLOSES IN ${closesIn(poll.closes_at, now)}`}</span>
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="display text-[28px] sm:text-[40px] leading-[1]">{poll.title}</h2>
        {poll.description && <p className="text-[16px] text-ink-soft">{poll.description}</p>}
      </div>
      {cover && (
        <div className="relative w-full aspect-[16/9] max-w-[560px] rounded-xl overflow-hidden">
          <Image src={cover} alt={poll.cover_image_alt} fill sizes="(max-width: 640px) 100vw, 560px" className="object-cover" />
        </div>
      )}
      {poll.status === "paused" ? (
        <p className="rounded-xl bg-blue/30 border-2 border-night px-4 py-3 font-semibold" role="status">
          Back soon. This ballot is paused for a moment.
        </p>
      ) : (
        <div role="radiogroup" aria-label="Answers" className="flex flex-col gap-2">
          {poll.options.map((o, j) => {
            const on = pick === o.id;
            const img = publicImageUrl("content-images", o.image_path);
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPick(o.id)}
                className={`flex items-center gap-3 min-h-14 p-2.5 rounded-xl border-2 text-left cursor-pointer ${on ? "border-night bg-white" : "border-night/25 hover:border-night/60"}`}
              >
                <span className="w-9 h-9 shrink-0 rounded-md border-2 border-night flex items-center justify-center display text-[22px]" aria-hidden>
                  {on ? "✕" : ""}
                </span>
                <span className="font-mono text-[13px] font-semibold w-4">{"ABCDEF"[j]}</span>
                {img && <Image src={img} alt="" width={44} height={44} className="w-11 h-11 rounded-lg object-cover shrink-0" />}
                <span className="flex flex-col">
                  <span className="text-[17px] font-semibold">{o.label}</span>
                  {o.sub && <span className="text-[13px] text-ink-soft">{o.sub}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {msg && !msg.ok && <p role="alert" className="text-[14px] font-semibold text-[#B0306A]">{msg.text}</p>}
      <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] lg:static -mx-5 sm:mx-0 px-5 sm:px-0 py-3 lg:py-0 bg-paper flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t-2 border-night pt-4">
        <span className="font-mono text-[11px] font-semibold tracking-[0.08em]">SIGNED: {nickname.toUpperCase()} · ONE VOTE PER BALLOT</span>
        <button
          ref={sealBtn}
          type="button"
          onClick={cast}
          disabled={!pick || pending || poll.status === "paused"}
          className="inline-flex items-center justify-center gap-3 min-h-14 pl-1.5 pr-6 rounded-full bg-night text-ink font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="w-11 h-11 rounded-full bg-surface flex items-center justify-center" aria-hidden>
            <Lightstick color={pick ? "#B69AFF" : "#5D5288"} width={15} glow={pick ? "soft" : "none"} />
          </span>
          {pending ? "Sealing…" : pick ? "Light it up · seal my vote" : "Mark a box first"}
        </button>
      </div>
    </div>
  );
}
