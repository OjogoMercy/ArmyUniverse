import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/dal";
import { formatArmyNo, levelInfo, LEVELS } from "@/lib/constants";
import { historyLine, stubDate, type FeedEvent } from "@/lib/community";
import { AvatarEditor } from "@/components/avatar-editor";
import { signOut } from "@/app/actions/auth";
import { Studio, type ProfileData } from "./studio";
import { AccountSettings } from "./account-settings";

export const metadata: Metadata = { title: "Your ARMY ID" };

export default function ProfilePage() {
  return (
    <main className="relative isolate mx-auto max-w-[1280px] px-4 sm:px-8 pt-8 sm:pt-12 pb-16 flex flex-col gap-12">
      <div className="mood mood-profile" aria-hidden />
      <Suspense fallback={<div className="h-[640px] rounded-[28px] bg-surface animate-pulse" aria-busy="true" aria-label="Loading your ARMY ID" />}>
        <Profile />
      </Suspense>
    </main>
  );
}

async function Profile() {
  const me = await requireMember();
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_profile");
  const p = data as ProfileData;
  const lvl = levelInfo(me.level);
  const BG = [
    "bg-[linear-gradient(150deg,#B69AFF,#DCCBFF)]",
    "bg-[linear-gradient(150deg,#F5F0FF,#E6DAFF)]",
    "bg-[linear-gradient(150deg,#F28BC5,#F8C6E2)]",
    "bg-[linear-gradient(150deg,#72B8FF,#C4E1FF)]",
  ];
  const stats = [
    { k: "SONG WARS VOTES", v: p.stats.song_votes.toLocaleString("en-US"), line: p.stats.top_song ? `${p.stats.top_song.title} got your light ${p.stats.top_song.count} ${p.stats.top_song.count === 1 ? "time" : "times"}.` : "Your first vote is waiting." },
    { k: "TRIVIA ACCURACY", v: p.stats.trivia_accuracy === null ? "—" : `${p.stats.trivia_accuracy}%`, line: p.stats.trivia_best_category ? `Strongest on ${p.stats.trivia_best_category}.` : p.stats.trivia_answers ? `${p.stats.trivia_answers} questions answered.` : "Play today’s set to start." },
    { k: "BORAHAE SENT", v: p.stats.borahae >= 1000 ? `${(p.stats.borahae / 1000).toFixed(1)}K` : String(p.stats.borahae), line: p.stats.borahae_top_pct ? `Top ${p.stats.borahae_top_pct}% of the Universe.` : "Send one from the Fan Zone." },
    { k: "POLLS VOTED", v: String(p.stats.polls_voted), line: p.stats.polls_voted ? "Every one sealed and private." : "Your first ballot is waiting." },
  ];
  const earned = p.badges.filter((b) => b.earned).length;

  return (
    <>
      <Studio data={p} me={{ id: me.id, nickname: me.nickname, planet: me.planet, bias: me.bias, wrecker: me.wrecker, avatar_path: me.avatar_path, army_no: formatArmyNo(me.army_no), level: me.level, joined: new Date(me.joined_at).getFullYear() }} />

      {/* JOURNEY */}
      <section aria-label="Your ARMY journey" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="display text-[clamp(32px,5vw,56px)] leading-[0.95]">
            Your ARMY <span className="serif-i text-lavender">journey</span>
          </h2>
          <span className="font-mono text-[13px] text-lavender">{me.lifetime_stardust.toLocaleString("en-US")} LIFETIME STARDUST</span>
        </div>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
          {LEVELS.map((l, i) => {
            const reached = me.level >= l.level;
            const current = me.level === l.level;
            const next = LEVELS[i + 1];
            return (
              <li key={l.level} className={`rounded-2xl p-4 flex flex-col gap-1.5 ${current ? "bg-[linear-gradient(140deg,#B69AFF,#DCCBFF_60%,#F6C8E3)] text-night shadow-[0_14px_36px_rgb(182_154_255/0.35)]" : reached ? "bg-lilac/12 border border-lilac/25" : "border-2 border-dashed border-line-2 text-muted"}`}>
                <span className="font-mono text-[11px] font-semibold">0{l.level}{current ? " · YOU ARE HERE" : ""}</span>
                <span className="text-[26px] leading-none" aria-hidden>{l.emoji}</span>
                <span className="text-[15px] font-semibold">{l.name}</span>
                <span className="text-[12px] opacity-80">{l.min}{next ? `–${next.min - 1}` : "+"} Stardust</span>
                <span className="text-[12px]">{reached ? "✓ " : "🔒 "}{l.unlock}</span>
              </li>
            );
          })}
        </ol>
        <p className="text-[14px] text-muted">
          {lvl.emoji} {lvl.name}. Earn Stardust by checking in, playing trivia and voting. See today’s chances on Home.
        </p>
      </section>

      {/* STATS */}
      <section aria-label="Your ARMY so far" className="flex flex-col gap-5">
        <h2 className="display text-[clamp(32px,5vw,56px)] leading-[0.95]">
          Your ARMY <span className="serif-i text-lavender">so far</span>
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.map((s, i) => (
            <div key={s.k} className={`${BG[i]} text-night rounded-[22px] p-4 sm:p-5 flex flex-col gap-2 ${["-rotate-1", "rotate-1", "-rotate-[0.5deg]", "rotate-[1.5deg]"][i]}`}>
              <span className="font-mono text-[10px] sm:text-[11px] font-semibold tracking-[0.1em]">{s.k}</span>
              <span className="display text-[40px] sm:text-[56px] leading-none">{s.v}</span>
              <span className="text-[13px]">{s.line}</span>
            </div>
          ))}
        </div>
      </section>

      {/* BADGES */}
      <section aria-label="Badges" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="display text-[clamp(32px,5vw,56px)] leading-[0.95]">
            Charm <span className="serif-i text-lavender">bracelet</span>
          </h2>
          <span className="font-mono text-[13px] text-rose">{earned} / {p.badges.length} CHARMS</span>
        </div>
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[28px] p-3 sm:p-4 bg-lilac/[0.07] border border-lilac/15">
          {p.badges.map((b, i) => (
            <li key={b.slug} className={`rounded-2xl p-4 flex flex-col items-center text-center gap-2 ${b.earned ? "foil" : "border-2 border-dashed border-line-2"}`}>
              <span
                aria-hidden
                className="w-14 h-14 flex items-center justify-center text-[22px]"
                style={{
                  borderRadius: ["50%", "14px", "50% 50% 50% 8px", "50%"][i % 4],
                  background: b.earned ? ["#B69AFF", "#72B8FF", "#F28BC5", "#FFFFFF"][i % 4] : "transparent",
                  border: b.earned ? "2px solid rgb(255 255 255 / 0.8)" : "2px dashed #5D5288",
                  boxShadow: b.earned ? "0 6px 16px rgb(23 21 46 / 0.18)" : undefined,
                  color: b.earned ? "#17152E" : "#5D5288",
                }}
              >
                ✦
              </span>
              <span className={`relative text-[14px] font-semibold ${b.earned ? "" : "text-muted"}`}>{b.name}</span>
              <span className={`relative text-[12px] ${b.earned ? "text-ink-soft" : "text-muted"}`}>
                {b.how}
                {!b.earned && b.progress ? ` · ${b.progress}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* TICKET STUBS */}
      <section aria-label="Your journey so far" className="flex flex-col gap-5">
        <h2 className="display text-[clamp(32px,5vw,56px)] leading-[0.95]">
          Ticket <span className="serif-i text-lavender">stubs</span>
        </h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(p.history as FeedEvent[])
            .map((e) => ({ e, line: historyLine(e) }))
            .filter((x) => x.line)
            .slice(0, 12)
            .map(({ e, line }, i) => (
              <li key={i} className={`flex rounded-2xl overflow-hidden ${i === 0 ? "surface-light" : "bg-surface border border-line"} ${i % 2 ? "rotate-[0.5deg]" : "-rotate-[0.5deg]"}`}>
                <div className="flex-1 p-4 flex flex-col gap-1">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.1em] opacity-80">{line![0]}</span>
                  <span className="text-[15px] font-semibold">{line![1]}</span>
                </div>
                <div className="w-20 flex items-center justify-center border-l-2 border-dashed border-current/20 font-mono text-[12px] font-semibold">{stubDate(e.at, me.community_day)}</div>
              </li>
            ))}
        </ul>
      </section>

      {/* ACCOUNT */}
      <section aria-label="Account" className="flex flex-col gap-5">
        <h2 className="display text-[clamp(28px,4vw,44px)] leading-[0.95]">
          Account <span className="serif-i text-lavender">settings</span>
        </h2>
        <AvatarEditor memberId={me.id} nickname={me.nickname} planet={me.planet} avatarPath={me.avatar_path} />
        <AccountSettings nickname={me.nickname} planet={me.planet} />
        <form action={signOut}>
          <button type="submit" className="min-h-12 px-6 rounded-full border border-line-3 font-semibold cursor-pointer">Log out</button>
        </form>
      </section>
    </>
  );
}
