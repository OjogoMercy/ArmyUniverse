import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireMember, type MemberStatus } from "@/lib/dal";
import { formatArmyNo, levelInfo, memberName, nextLevel, planetBySlug, REWARDS } from "@/lib/constants";
import { publicImageUrl } from "@/lib/images";
import { feedLine, timeAgo, universeColour, type FeedEvent } from "@/lib/community";
import { fieldSize, roundName, type SwBoard } from "@/lib/song-wars";
import type { TriviaToday } from "@/lib/trivia";
import type { MemberPoll } from "@/lib/polls";
import { Marquee } from "@/components/chrome";
import { Avatar } from "@/components/avatar";
import { Photocard, Toploader } from "@/components/photocard";
import { RaiseLightstick } from "@/components/home/raise-lightstick";
import { LevelUpMoment } from "@/components/home/level-up";
import { ColourVote } from "@/components/home/colour-vote";
import { Atmosphere, ShootingStars } from "@/components/landing/atmosphere";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}

type ColourWeek = { poll_id: string; closes_at: string; current: string; options: { id: string; label: string; slug: string }[]; my_option: string | null };

function dayLabel(isoDay: string) {
  const d = new Date(isoDay + "T12:00:00Z");
  const wd = d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }).toUpperCase();
  return `${wd} ${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function HomeContent() {
  const me = await requireMember();
  const supabase = await createClient();
  const [sw, trivia, polls, colour, feed] = await Promise.all([
    supabase.rpc("song_wars_board").then((r) => r.data as SwBoard | null),
    supabase.rpc("trivia_today").then((r) => r.data as TriviaToday),
    supabase.rpc("polls_board").then((r) => (r.data ?? []) as MemberPoll[]),
    supabase.rpc("colour_week").then((r) => r.data as ColourWeek | null),
    supabase.rpc("home_feed").then((r) => (r.data ?? []) as FeedEvent[]),
  ]);
  // Request time (this component is already request-time: it reads the session).
  const now = sw ? new Date(sw.server_now).getTime() : requestNow();

  const lvl = levelInfo(me.level);
  const planet = planetBySlug(me.planet);
  const bias = memberName(me.bias);
  const wrecker = memberName(me.wrecker);
  const since = new Date(me.joined_at).getFullYear();
  const uColour = universeColour(colour?.current);

  // Song Wars state for the lineup + progress checklist.
  const swRound = sw?.rounds.find((r) => r.round_no === sw.tournament.current_round);
  const swLive = sw?.tournament.phase === "voting" && Boolean(swRound);
  const swMatches = swLive && sw && swRound ? sw.matches.filter((m) => m.round_no === swRound.round_no) : [];
  const swVotedRound = swMatches.some((m) => m.my_pick);
  const swNext = swMatches.find((m) => !m.my_pick) ?? swMatches[0];
  const songTitle = (id: string | null) => sw?.songs.find((s) => s.id === id)?.title ?? "";
  const swRoundName = sw && swRound ? roundName(fieldSize(sw.tournament.size, swRound.round_no)) : "";

  const scored = trivia?.played_today.find((p) => p.scored);
  const openPolls = polls.filter((p) => p.status === "live");
  const unvoted = openPolls.filter((p) => !p.voted);
  const waiting = [swLive && !swVotedRound, !scored, unvoted.length > 0].filter(Boolean).length;

  const chips = [
    me.checkin_streak > 0 ? `${me.checkin_streak}-DAY STREAK` : "START A STREAK",
    bias ? `BIAS · ${bias.toUpperCase()}` : null,
    wrecker ? `WRECKER · ${wrecker.toUpperCase()}` : null,
    `${lvl.emoji} ${lvl.name.toUpperCase()}`,
  ].filter(Boolean) as string[];

  const marquee =
    [
      swLive ? `SONG WARS · ${swRoundName.toUpperCase()} IS LIVE` : null,
      "DAILY TRIVIA RESETS AT MIDNIGHT (WAT)",
      `${me.lights_today} ARMY IN THE UNIVERSE TONIGHT`,
      openPolls.length ? `${openPolls.length} SEALED ${openPolls.length === 1 ? "BALLOT" : "BALLOTS"} OPEN` : null,
      "VOTE THE COLOUR OF NEXT WEEK",
      "BORAHAE",
    ]
      .filter(Boolean)
      .join(" ✦ ") + " ✦";

  const SW_LABEL: Record<string, string> = {
    voting: "LIVE NOW",
    scheduled: "STARTS SOON",
    complete: "CHAMPION CROWNED",
    paused: "BACK SOON",
    between_rounds: "BETWEEN ROUNDS",
    awaiting_admin: "NEXT ROUND SOON",
  };
  const swLabel = sw ? SW_LABEL[sw.tournament.phase] ?? "NEXT SEASON" : "NEXT SEASON";
  const champion = sw?.tournament.phase === "complete" ? songTitle(sw.matches.find((m) => m.round_no === sw.tournament.rounds)?.winner ?? null) : "";

  return (
    <main className="relative isolate">
      <Atmosphere />
      <div className="mood mood-home" aria-hidden />
      <Marquee tone="night" tilt={false} text={marquee} />
      {me.level > me.level_seen && <LevelUpMoment emoji={lvl.emoji} name={lvl.name} unlock={lvl.unlock} />}

      {/* HERO */}
      <section id="top" className="relative mx-auto max-w-[1280px] px-4 sm:px-8 pt-8 sm:pt-12 pb-8 flex flex-col lg:flex-row lg:items-center gap-10">
        <ShootingStars />
        <div className="lg:flex-[999_1_560px] min-w-0 flex flex-col gap-6">
          <span className="eyebrow font-medium text-muted">WELCOME BACK, ARMY — {dayLabel(me.community_day)}</span>
          <h1 className="m-0 flex flex-col gap-2">
            <span className="display text-[clamp(44px,9vw,104px)] leading-[0.9] tracking-[-0.05em] [overflow-wrap:anywhere]">{me.nickname},</span>
            <span className="serif-i text-[clamp(26px,4vw,48px)] leading-[1.1]">
              the universe has been a little <span className="text-lavender">quiet</span> without you.
            </span>
          </h1>
          <ul className="flex flex-wrap gap-2" aria-label="Your ARMY ID">
            {chips.map((c) => (
              <li key={c} className="px-3.5 py-2 rounded-full border border-line bg-surface font-mono text-[12px] font-semibold tracking-[0.08em]">
                {c}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:flex-[1_1_320px] flex flex-col items-center gap-5">
          <Toploader tilt={-2}>
            <Photocard
              size="md"
              nickname={me.nickname}
              planet={me.planet}
              tagRight={`No. ${formatArmyNo(me.army_no)}`}
              subtitle={`planet ${planet.name.toLowerCase()} · since ${since}`}
              photoUrl={publicImageUrl("avatars", me.avatar_path)}
            />
            <span aria-hidden className="absolute -right-4 top-10 px-2.5 py-1.5 rounded-lg bg-rose text-night font-mono text-[11px] font-semibold tracking-[0.1em] rotate-6">
              {lvl.emoji} LV {lvl.level}
            </span>
          </Toploader>
          <RaiseLightstick checkedIn={me.checked_in_today} streak={me.checkin_streak} />
        </div>
      </section>

      <StardustProgress
        me={me}
        trivia={scored ? { done: true, earned: scored.stardust } : { done: false, earned: 0 }}
        ballots={{ open: openPolls.length, left: unvoted.length }}
        songWars={{ live: swLive, voted: swVotedRound }}
      />

      {/* THE UNIVERSE TONIGHT + COLOUR */}
      <section aria-label="The shared universe" data-universe-scope className="mx-auto max-w-[1280px] px-4 sm:px-8 pb-10 flex flex-col lg:flex-row gap-4">
        <div
          className="relative overflow-hidden lg:flex-[2_1_0] rounded-[28px] bg-deep bg-[radial-gradient(90%_70%_at_50%_120%,rgb(182_154_255/0.22),transparent_70%)] border border-line min-h-[220px] sm:min-h-[280px] flex items-end p-6 sm:p-8"
          style={{ ["--u-default" as string]: uColour.hex }}
        >
          <UniverseDots count={me.lights_today} />
          <div className="relative flex flex-col gap-1">
            <span className="eyebrow text-muted">THE UNIVERSE TONIGHT · {uColour.name.toUpperCase()}</span>
            <span
              className="display text-[64px] sm:text-[88px] leading-none"
              style={{ color: "var(--u-colour, var(--u-default))" }}
              role="img"
              aria-label={`${me.lights_today} lights, one for every ARMY who checked in today`}
            >
              {me.lights_today.toLocaleString("en-US")}
            </span>
            <span className="serif-i text-[20px] sm:text-[24px]">{me.lights_today === 1 ? "light" : "lights"}, one for every ARMY here today.</span>
          </div>
        </div>
        {colour && (
          <div className="lg:flex-[1_1_0] rounded-[28px] bg-surface border border-line p-5 sm:p-6">
            <ColourVote options={colour.options} myOption={colour.my_option} current={colour.current} />
          </div>
        )}
      </section>

      {/* TODAY'S LINEUP */}
      <section aria-label="Today in the Universe" className="mx-auto max-w-[1280px] px-4 sm:px-8 pb-12 flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="display text-[clamp(36px,5vw,64px)] leading-[0.95]">
            Today’s <span className="serif-i text-lavender">lineup</span>
          </h2>
          <span className="eyebrow text-muted">{waiting ? `${waiting} ${waiting === 1 ? "THING" : "THINGS"} WAITING FOR YOU` : "ALL DONE FOR TODAY ✦"}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          <Link href="/song-wars" className="au-lift surface-light text-night rounded-[22px] p-5 flex flex-col gap-3 no-underline md:-rotate-1 shadow-[0_12px_32px_rgb(242_139_197/0.18)]">
            <span className="eyebrow text-[#B83C82]">SONG WARS · {swLabel}</span>
            {swLive && swNext ? (
              <>
                <span className="display text-[28px] leading-[0.95]">
                  {songTitle(swNext.song_a)} <span className="serif-i font-normal">vs</span> {songTitle(swNext.song_b)}
                </span>
                <span className="grid grid-cols-3 gap-2 font-mono text-[11px] border-t-2 border-dashed border-night/30 pt-3">
                  <span>ROUND<br /><strong>{swRoundName.toUpperCase()}</strong></span>
                  <span>VOTED<br /><strong>{swMatches.filter((m) => m.my_pick).length} / {swMatches.length}</strong></span>
                  <span>CLOSES<br /><strong>{timeLeft(swRound!.closes_at, now)}</strong></span>
                </span>
              </>
            ) : (
              <span className="display text-[26px] leading-[0.95]">{champion ? `${champion} won ${sw!.tournament.title}` : "Two songs. One light."}</span>
            )}
          </Link>

          <Link href="/trivia" className="au-lift bg-blue text-night rounded-[22px] p-5 flex flex-col gap-3 no-underline md:mt-6 md:rotate-1">
            <span className="eyebrow">DAILY TRIVIA · {scored ? `PLAYED ${scored.correct}/5` : "NOT PLAYED"}</span>
            <span className="display text-[26px] leading-[0.95]">{scored ? "Bead earned today ✦" : "Keep the bracelet going"}</span>
            <Bracelet streak={trivia?.streak ?? 0} />
            <span className="text-[13px]">5 questions · 15 seconds each · one bead per day</span>
          </Link>

          <Link href="/polls" className="au-lift surface-wars border border-rose/30 text-ink rounded-[22px] p-5 flex flex-col gap-3 no-underline md:-rotate-[0.5deg]">
            <span className="eyebrow text-rose">BALLOT · {openPolls.length} OPEN</span>
            {unvoted[0] ? (
              <>
                <span className="text-[18px] font-semibold leading-snug">{unvoted[0].title}</span>
                <span className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-muted">
                  {unvoted[0].options.slice(0, 4).map((o) => (
                    <span key={o.id}>☐ {o.label.toUpperCase()}</span>
                  ))}
                </span>
              </>
            ) : (
              <span className="text-[17px] font-semibold">{openPolls.length ? "Every ballot sealed ✦" : "No ballots open right now."}</span>
            )}
            <span className="text-[13px] text-muted">Results sealed · admins only</span>
          </Link>
        </div>
      </section>

      {/* WHILE YOU WERE AWAY + PODIUM: the warm community band */}
      <section aria-label="Community" className="mx-auto max-w-[1280px] px-4 sm:px-8 pb-16">
        <div className="surface-community rounded-[32px] p-5 sm:p-8 flex flex-col lg:flex-row gap-6">
        <div className="lg:flex-[3_1_0] flex flex-col gap-4">
          <h2 className="display text-[clamp(32px,4vw,48px)] leading-[0.95]">
            While you were <span className="serif-i text-[#B83C82]">away</span>
          </h2>
          <ol className="flex flex-col">
            {feed
              .map((e) => ({ e, line: feedLine(e) }))
              .filter((x) => x.line)
              .slice(0, 8)
              .map(({ e, line }, i) => (
                <li key={i} className="grid grid-cols-[36px_1fr_auto] gap-3 items-baseline py-3 border-b border-night/10 last:border-b-0">
                  <span className="font-mono text-[12px] text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-[15px]">
                    <strong>{line![0]}</strong> {line![1]}
                  </span>
                  <span className="font-mono text-[11px] text-ink-soft">{timeAgo(e.at, now)}</span>
                </li>
              ))}
            {feed.length === 0 && <li className="text-ink-soft text-[15px] py-3">Quiet so far. Go make some noise.</li>}
          </ol>
        </div>
        <div className="lg:flex-[2_1_0] rounded-[24px] bg-white/70 border border-white p-5 sm:p-6 flex flex-col gap-4 shadow-[0_10px_30px_rgb(23_21_46/0.08)]">
          <h2 className="eyebrow text-ink-soft">THIS WEEK’S TRIVIA PODIUM</h2>
          <Podium board={trivia?.board ?? []} />
          <Link href="/trivia" className="self-start font-mono text-[12px] font-semibold tracking-[0.08em] no-underline text-violet-ink">
            FULL LEADERBOARD →
          </Link>
        </div>
        </div>
      </section>
    </main>
  );
}

function requestNow() {
  return new Date().getTime();
}

function timeLeft(iso: string, now: number) {
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return d ? `${d}D ${h}H` : h ? `${h}H ${m}M` : `${m}M`;
}

function StardustProgress({
  me,
  trivia,
  ballots,
  songWars,
}: {
  me: MemberStatus;
  trivia: { done: boolean; earned: number };
  ballots: { open: number; left: number };
  songWars: { live: boolean; voted: boolean };
}) {
  const lvl = levelInfo(me.level);
  const next = nextLevel(me.level);
  const pct = next ? Math.min(100, ((me.lifetime_stardust - lvl.min) / (next.min - lvl.min)) * 100) : 100;
  const nextDay = me.checkin_streak + 1;
  const bonus = !me.checked_in_today && (nextDay === 3 || nextDay === 7) ? (nextDay === 3 ? REWARDS.streak3 : REWARDS.streak7) : 0;
  const triviaMax = REWARDS.triviaComplete + 5 * REWARDS.triviaCorrect;

  const items = [
    { label: "Raise your lightstick", value: `+${REWARDS.checkin}${bonus ? ` +${bonus} streak` : ""}`, done: me.checked_in_today, href: "#top" },
    { label: "Daily trivia", value: trivia.done ? `+${trivia.earned}` : `up to +${triviaMax}`, done: trivia.done, href: "/trivia" },
    ...(ballots.open ? [{ label: `Open ballots · ${ballots.left} left`, value: `+${REWARDS.vote} each`, done: ballots.left === 0, href: "/polls" }] : []),
    ...(songWars.live ? [{ label: "Song Wars round vote", value: `+${REWARDS.vote}`, done: songWars.voted, href: "/song-wars" }] : []),
  ];
  const left =
    (me.checked_in_today ? 0 : REWARDS.checkin + bonus) +
    (trivia.done ? 0 : triviaMax) +
    ballots.left * REWARDS.vote +
    (songWars.live && !songWars.voted ? REWARDS.vote : 0);
  const nudge = !left
    ? "You’ve earned everything on offer today. Borahae ✦"
    : !trivia.done
      ? `Finish today’s trivia to get up to +${triviaMax} more.`
      : `Up to +${left} more Stardust waiting today.`;

  return (
    <section id="stardust" aria-label="Daily Stardust progress" className="mx-auto max-w-[1280px] px-4 sm:px-8 pb-10 scroll-mt-20">
      <div className="surface-light rounded-[28px] p-5 sm:p-7 flex flex-col lg:flex-row gap-6 shadow-[0_16px_40px_rgb(12_10_30/0.35)]">
        <div className="flex-1 flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <span className="eyebrow text-ink-soft">DAILY STARDUST</span>
            <span className="font-mono text-[13px] text-violet-ink font-semibold">+{me.today_stardust} today</span>
          </div>
          <span className="text-[17px] font-semibold">
            {lvl.emoji} {lvl.name} ·{" "}
            {next ? (
              <span className="text-ink-soft font-normal">
                {me.lifetime_stardust} / {next.min} to {next.emoji} {next.name} · {next.min - me.lifetime_stardust} to go
              </span>
            ) : (
              <span className="text-ink-soft font-normal">{me.lifetime_stardust.toLocaleString("en-US")} lifetime Stardust</span>
            )}
          </span>
          <div className="h-3 rounded-full bg-night/10 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Progress to next level">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,#8F6BFF,#B69AFF_55%,#F28BC5)]" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[14px] text-ink-soft">{nudge}</p>
        </div>
        <ul className="lg:w-[420px] flex flex-col gap-1.5" aria-label="Today's checklist">
          {items.map((it) => (
            <li key={it.label}>
              <Link href={it.href} className={`flex items-center gap-3 min-h-11 px-3 rounded-xl no-underline ${it.done ? "bg-white/35" : "bg-white/80 hover:bg-white shadow-[0_1px_0_rgb(23_21_46/0.06)]"}`}>
                <span aria-hidden className={`w-6 h-6 rounded-md flex items-center justify-center text-[12px] font-bold ${it.done ? "bg-night text-ink" : "border-2 border-dashed border-ink-soft/50"}`}>
                  {it.done ? "✓" : ""}
                </span>
                <span className={`flex-1 text-[14px] ${it.done ? "text-ink-soft line-through decoration-1" : ""}`}>{it.label}</span>
                <span className="font-mono text-[12px] text-violet-ink font-semibold">{it.value}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Bracelet({ streak }: { streak: number }) {
  const earned = streak === 0 ? 0 : ((streak - 1) % 7) + 1;
  return (
    <span role="img" aria-label={`Streak bracelet: ${earned} of 7 beads`} className="flex items-center">
      {"BORAHAE".split("").map((ch, i) => (
        <span key={i} className="flex items-center">
          <span className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-[11px] font-bold ${i < earned ? "bg-night text-ink" : "border-2 border-dashed border-night/40"}`}>
            {i < earned ? ch : ""}
          </span>
          {i < 6 && <span className="w-1.5 h-1.5 rounded-full mx-px bg-night/50" />}
        </span>
      ))}
    </span>
  );
}

function Podium({ board }: { board: TriviaToday["board"] }) {
  const top = board.filter((r) => r.rank <= 3).slice(0, 3);
  if (top.length === 0) return <p className="text-[14px] text-ink-soft">No scores yet this week.</p>;
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const heights: Record<number, string> = { 1: "h-36", 2: "h-28", 3: "h-20" };
  const colours: Record<number, string> = { 1: "bg-lavender", 2: "bg-blue", 3: "bg-rose" };
  return (
    <div className="grid grid-cols-3 gap-2 items-end">
      {order.map((r) => (
        <div key={r.nickname} className="flex flex-col items-center gap-1.5 min-w-0">
          <Avatar avatarPath={r.avatar_path} planet="lilac-moon" nickname={r.nickname} size={36} />
          <span className="text-[12px] font-semibold truncate max-w-full">{r.nickname}</span>
          <span className="font-mono text-[11px] text-ink-soft">{r.points.toLocaleString("en-US")}</span>
          <div className={`w-full ${heights[r.rank] ?? "h-16"} ${colours[r.rank] ?? "bg-raised"} rounded-t-xl flex items-start justify-center pt-2 display text-[28px] text-night`}>{r.rank}</div>
        </div>
      ))}
    </div>
  );
}

// Deterministic scatter, capped for performance on low-end phones.
function scatter(n: number) {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: n }, () => ({
    size: 2 + Math.round(rnd() * 5),
    left: (2 + rnd() * 96).toFixed(1),
    top: (4 + rnd() * 90).toFixed(1),
    delay: (rnd() * 3).toFixed(2),
  }));
}

function UniverseDots({ count }: { count: number }) {
  const dots = scatter(Math.min(Math.max(count, 12), 220));
  return (
    <div aria-hidden className="absolute inset-0">
      {dots.map((d, i) => {
        const real = i < count;
        return (
          <span
            key={i}
            className="absolute rounded-full au-twinkle"
            style={{
              left: `${d.left}%`,
              top: `${d.top}%`,
              width: d.size,
              height: d.size,
              background: real ? "var(--u-colour, var(--u-default))" : "#4A4072",
              boxShadow: real ? `0 0 ${d.size * 2 + 4}px var(--u-colour, var(--u-default))` : undefined,
              animationDelay: `${d.delay}s`,
            }}
          />
        );
      })}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-10 flex flex-col gap-6" aria-busy="true" aria-label="Loading your universe">
      <div className="h-4 w-56 rounded bg-surface animate-pulse" />
      <div className="h-24 w-full max-w-[640px] rounded-2xl bg-surface animate-pulse" />
      <div className="h-[200px] w-full rounded-[28px] bg-surface animate-pulse" />
      <div className="h-[280px] w-full rounded-[28px] bg-surface animate-pulse" />
    </div>
  );
}
