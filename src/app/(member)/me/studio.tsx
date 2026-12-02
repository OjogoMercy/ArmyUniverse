"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { saveStudio, type StudioInput } from "@/app/actions/profile";
import { CHARMS, DecoratedCard, EFFECTS, ORBS, STICKERS, StudioLightstick } from "@/components/studio-art";
import { levelInfo, memberName, MEMBERS, planetBySlug, REWARDS } from "@/lib/constants";
import { publicImageUrl } from "@/lib/images";
import { celebrateStardust } from "@/lib/stardust";
import { HoloTilt } from "@/components/holo-tilt";

export type ProfileData = {
  card: { orb: string; charm: string; effect: string | null; frame: string | null; holo: boolean; stickers: string[]; saved_at: string | null };
  unlocks: string[];
  unlockables: { slug: string; kind: string; name: string; hint: string | null }[];
  badges: { slug: string; name: string; how: string; earned: boolean; earned_at: string | null; progress: string | null }[];
  stats: {
    song_votes: number;
    top_song: { title: string; count: number } | null;
    trivia_answers: number;
    trivia_accuracy: number | null;
    trivia_best_category: string | null;
    borahae: number;
    borahae_top_pct: number | null;
    polls_voted: number;
    trivia_streak: number;
    trivia_best: number;
  };
  history: { type: string; payload: Record<string, unknown>; at: string }[];
  completion: { done: boolean; bias: boolean; wrecker: boolean; card_saved: boolean; avatar: boolean };
};

type Me = { id: string; nickname: string; planet: string; bias: string | null; wrecker: string | null; avatar_path: string | null; army_no: string; level: number; joined: number };

const on = (b: boolean) => (b ? "border-ink bg-raised" : "border-line");

export function Studio({ data, me }: { data: ProfileData; me: Me }) {
  const [card, setCard] = useState(data.card);
  const [bias, setBias] = useState<string | null>(me.bias);
  const [wrecker, setWrecker] = useState<string | null>(me.wrecker);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const unlocked = (slug: string) => data.unlocks.includes(slug);
  const hint = (slug: string) => data.unlockables.find((u) => u.slug === slug)?.hint ?? "Locked";
  const set = (patch: Partial<typeof card>) => {
    setCard((c) => ({ ...c, ...patch }));
    setDirty(true);
    setMsg(null);
  };
  const lvl = levelInfo(me.level);

  const pickMember = (slug: string) => {
    setDirty(true);
    setMsg(null);
    if (bias === slug) return setBias(null);
    if (wrecker === slug) {
      setWrecker(bias);
      setBias(slug);
      return;
    }
    if (!bias) return setBias(slug);
    setWrecker(slug);
  };

  const save = () =>
    start(async () => {
      const { orb, charm, effect, frame, holo, stickers } = card;
      const r = await saveStudio({ orb, charm, effect, frame, holo, stickers: stickers as StudioInput["stickers"], bias, wrecker });
      if (!r.ok) return setMsg({ ok: false, text: r.message ?? "Couldn't save." });
      setDirty(false);
      setMsg({ ok: true, text: r.completed ? `SAVED · PROFILE COMPLETE · +${REWARDS.profileComplete} STARDUST ✦` : "SAVED · NOW SHINING IN THE UNIVERSE" });
      if (r.completed) celebrateStardust(REWARDS.profileComplete);
    });

  const completion = data.completion;
  const todo = [
    { done: completion.bias || Boolean(bias), label: "Pick your bias" },
    { done: completion.wrecker || Boolean(wrecker), label: "Pick your bias wrecker" },
    { done: completion.card_saved, label: "Save your card once" },
  ];
  const biasName = bias ? memberName(bias)!.toUpperCase() : "OT7";
  const btn = "flex items-center gap-2 min-h-11 px-3 rounded-xl border text-[13px] font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <section aria-label="Your photocard" className="flex flex-col lg:flex-row gap-8 lg:gap-12 items-start">
      {/* Card preview: pinned near the top on phones while you edit */}
      <div className="w-full lg:w-[380px] shrink-0 flex flex-col items-center gap-5 lg:sticky lg:top-24">
        <div className="self-stretch flex flex-col gap-1">
          <span className="eyebrow text-muted">ARMY ID · No. {me.army_no} · {lvl.emoji} {lvl.name.toUpperCase()}</span>
          <h1 className="display text-[clamp(40px,7vw,72px)] leading-[0.9]">
            Your <span className="serif-i text-lavender">photocard</span>
          </h1>
        </div>
        <div className="flex items-end justify-center gap-2 py-4">
          <HoloTilt className="rounded-[20px]" max={11}>
          <DecoratedCard
            nickname={me.nickname}
            planet={me.planet}
            subtitle={`planet ${planetBySlug(me.planet).name.toLowerCase()} · ARMY since ${me.joined}`}
            tagRight={`${biasName} BIASED`}
            photoUrl={publicImageUrl("avatars", me.avatar_path)}
            stickers={card.stickers}
            holo={card.holo}
            frame={card.frame}
          />
          </HoloTilt>
          <div className="hidden sm:block -ml-2">
            <StudioLightstick orb={card.orb} charm={card.charm} effect={card.effect} size={56} />
          </div>
        </div>
        <div className="flex flex-col items-center gap-2 w-full">
          <button type="button" onClick={save} disabled={pending} className="w-full sm:w-auto min-h-14 px-8 rounded-full bg-ink text-night font-semibold text-[16px] cursor-pointer disabled:opacity-60">
            {pending ? "Saving…" : "Save my card"}
          </button>
          <span role="status" className={`min-h-5 font-mono text-[11px] tracking-[0.1em] text-center ${msg && !msg.ok ? "text-rose" : "text-lavender"}`}>
            {msg?.text ?? (dirty ? "UNSAVED CHANGES" : "")}
          </span>
        </div>
        {!completion.done && (
          <div className="w-full rounded-2xl border border-lavender/50 bg-surface p-4 flex flex-col gap-2">
            <span className="eyebrow text-lavender">PROFILE COMPLETE · +{REWARDS.profileComplete} STARDUST</span>
            <ul className="flex flex-col gap-1">
              {todo.map((t) => (
                <li key={t.label} className={`flex items-center gap-2 text-[14px] ${t.done ? "text-muted line-through" : ""}`}>
                  <span aria-hidden className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] ${t.done ? "bg-ink text-night" : "border-2 border-dashed border-line-3"}`}>{t.done ? "✓" : ""}</span>
                  {t.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Studio */}
      <div className="flex-1 min-w-0 w-full flex flex-col gap-6">
        <Group title="01 · DECO YOUR TOPLOADER">
          <div className="flex flex-wrap gap-2">
            {STICKERS.map((s, i) => {
              const active = card.stickers.includes(s.slug);
              return (
                <button
                  key={s.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => set({ stickers: active ? card.stickers.filter((x) => x !== s.slug) : [...card.stickers, s.slug] })}
                  className={`min-h-11 px-4 rounded-xl border-2 font-mono text-[12px] font-semibold cursor-pointer ${active ? "text-night" : "border-dashed border-line-3"}`}
                  style={{ background: active ? s.colour : undefined, borderColor: active ? s.colour : undefined, transform: `rotate(${["-3deg", "2deg", "-1deg", "3deg", "-2deg", "1deg"][i]})` }}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </Group>

        <Group title="02 · LIGHTSTICK ORB">
          <div role="radiogroup" aria-label="Orb colour" className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {ORBS.map((o) => {
              const ok = unlocked(`orb-${o.slug}`);
              return (
                <button key={o.slug} type="button" role="radio" aria-checked={card.orb === o.slug} disabled={!ok} title={ok ? o.name : hint(`orb-${o.slug}`)} aria-label={ok ? o.name : `${o.name}, locked: ${hint(`orb-${o.slug}`)}`} onClick={() => set({ orb: o.slug })} className={`${btn} ${on(card.orb === o.slug)} justify-center`}>
                  <span aria-hidden className="w-4 h-4 rounded-full" style={{ background: o.hex, boxShadow: `0 0 8px ${o.hex}` }} />
                  {ok ? o.short : "🔒"}
                </button>
              );
            })}
          </div>
        </Group>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <Group title="03 · CHARM">
            <div role="radiogroup" aria-label="Charm" className="grid grid-cols-4 gap-2">
              {CHARMS.map((c) => {
                const ok = unlocked(`charm-${c.slug}`);
                return (
                  <button key={c.slug} type="button" role="radio" aria-checked={card.charm === c.slug} disabled={!ok} aria-label={ok ? c.name : `${c.name}, locked: ${hint(`charm-${c.slug}`)}`} title={ok ? c.name : hint(`charm-${c.slug}`)} onClick={() => set({ charm: c.slug })} className={`h-14 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${on(card.charm === c.slug)}`}>
                    <svg viewBox="30 30 60 60" width="28" height="28" aria-hidden><path d={c.d} fill={ok ? "#F5F0FF" : "#5D5288"} /></svg>
                  </button>
                );
              })}
            </div>
          </Group>
          <Group title="04 · EFFECT & CARD">
            <div className="flex flex-wrap gap-2">
              {EFFECTS.map((e) => {
                const ok = unlocked(`effect-${e.slug}`);
                const active = card.effect === e.slug;
                return (
                  <button key={e.slug} type="button" aria-pressed={active} disabled={!ok} title={ok ? e.name : hint(`effect-${e.slug}`)} onClick={() => set({ effect: active ? null : e.slug })} className={`${btn} ${on(active)}`}>
                    {e.name} {!ok && <span className="font-mono text-[10px] text-faint">🔒</span>}
                  </button>
                );
              })}
              <button type="button" aria-pressed={card.holo} onClick={() => set({ holo: !card.holo })} className={`${btn} ${on(card.holo)}`}>
                Holo foil card
              </button>
              <button type="button" aria-pressed={card.frame === "army-star"} disabled={!unlocked("frame-army-star")} title={unlocked("frame-army-star") ? "ARMY Star frame" : hint("frame-army-star")} onClick={() => set({ frame: card.frame === "army-star" ? null : "army-star" })} className={`${btn} ${on(card.frame === "army-star")}`}>
                ARMY Star frame {!unlocked("frame-army-star") && <span className="font-mono text-[10px] text-faint">🔒</span>}
              </button>
            </div>
            <p className="text-[12px] text-faint mt-2">Locked items show how to earn them when you hover or long-press.</p>
          </Group>
        </div>

        <Group title="05 · BIAS & BIAS WRECKER">
          <p className="text-[14px] text-muted -mt-1 mb-2">Tap once for your bias, tap another for your wrecker. Tap your wrecker to swap.</p>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {MEMBERS.map((m, i) => {
              const isB = bias === m.slug;
              const isW = wrecker === m.slug;
              return (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => pickMember(m.slug)}
                  aria-label={m.name + (isB ? ", your bias" : isW ? ", your bias wrecker" : "")}
                  aria-pressed={isB || isW}
                  className={`relative aspect-[3/4] rounded-xl border-2 cursor-pointer text-white ${isB ? "border-rose shadow-[0_8px_24px_rgb(242_139_197/0.45)]" : isW ? "border-blue shadow-[0_8px_24px_rgb(114_184_255/0.35)]" : "border-line"}`}
                  style={{ transform: `rotate(${i % 2 ? "1.5deg" : "-1.5deg"})` }}
                >
                  {/* Photo + scrim are clipped separately so the BIAS/WRECKER tag can sit outside the card edge. */}
                  <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[10px] bg-surface">
                    <Image src={m.photo} alt="" fill sizes="(min-width: 640px) 120px, 25vw" className="object-cover object-top" />
                    <span
                      className={`absolute inset-0 ${
                        isB
                          ? "bg-[linear-gradient(180deg,rgb(242_139_197/0.15)_30%,rgb(184_60_130/0.92))]"
                          : isW
                            ? "bg-[linear-gradient(180deg,rgb(114_184_255/0.12)_30%,rgb(30_60_120/0.9))]"
                            : "bg-[linear-gradient(180deg,rgb(23_21_46/0.25),transparent_25%,transparent_50%,rgb(23_21_46/0.9))]"
                      }`}
                    />
                  </span>
                  <span className="relative h-full flex flex-col justify-between p-2">
                    <span className="font-mono text-[9px] [text-shadow:0_1px_3px_rgb(0_0_0/0.6)]">PC 0{i + 1}</span>
                    <span className="text-[13px] font-bold leading-tight [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]">{m.name}</span>
                  </span>
                  {(isB || isW) && (
                    <span className={`absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-md font-mono text-[9px] font-semibold text-night whitespace-nowrap ${isB ? "bg-ink" : "bg-blue"}`}>{isB ? "BIAS ♥" : "WRECKER"}</span>
                  )}
                </button>
              );
            })}
          </div>
        </Group>
      </div>
    </section>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="eyebrow text-muted">{title}</span>
      {children}
    </div>
  );
}
