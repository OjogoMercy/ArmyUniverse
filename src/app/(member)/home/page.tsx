import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { requireMember } from "@/lib/dal";
import { formatArmyNo, levelInfo, memberName, planetBySlug } from "@/lib/constants";
import { Marquee } from "@/components/chrome";
import { Photocard, Toploader } from "@/components/photocard";
import { RaiseLightstick } from "@/components/home/raise-lightstick";
import { LevelUpMoment } from "@/components/home/level-up";
import { publicImageUrl } from "@/lib/images";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <>
      <Marquee
        tone="night"
        tilt={false}
        text="DAILY CHECK-IN RESETS AT MIDNIGHT (WAT) ✦ RAISE YOUR LIGHTSTICK FOR +5 STARDUST ✦ FIVE TRIVIA QUESTIONS A DAY ✦ SEAL YOUR BALLOTS ✦ SONG WARS ✦ BORAHAE ✦"
      />
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
    </>
  );
}

function dayLabel(isoDay: string) {
  const d = new Date(isoDay + "T12:00:00Z");
  const wd = d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }).toUpperCase();
  const dm = `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${wd} ${dm}`;
}

async function HomeContent() {
  const me = await requireMember();
  const lvl = levelInfo(me.level);
  const planet = planetBySlug(me.planet);
  const bias = memberName(me.bias);
  const wrecker = memberName(me.wrecker);
  const since = new Date(me.joined_at).getFullYear();
  const lights = me.lights_today;

  const chips = [
    me.checkin_streak > 0 ? `${me.checkin_streak}-DAY STREAK` : "START A STREAK",
    bias ? `BIAS · ${bias.toUpperCase()}` : null,
    wrecker ? `WRECKER · ${wrecker.toUpperCase()}` : null,
    `${lvl.emoji} ${lvl.name.toUpperCase()}`,
  ].filter(Boolean) as string[];

  return (
    <main>
      {me.level > me.level_seen && <LevelUpMoment emoji={lvl.emoji} name={lvl.name} unlock={lvl.unlock} />}

      {/* HERO */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-8 sm:pt-14 pb-10 flex flex-col lg:flex-row lg:items-center gap-10">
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

      {/* THE UNIVERSE TONIGHT */}
      <section aria-label="The shared universe" className="mx-auto max-w-[1280px] px-4 sm:px-8 pb-10">
        <div className="relative overflow-hidden rounded-[28px] bg-deep border border-line min-h-[220px] sm:min-h-[280px] flex items-end p-6 sm:p-8">
          <UniverseDots count={lights} />
          <div className="relative flex flex-col gap-1">
            <span className="eyebrow text-muted">THE UNIVERSE TONIGHT</span>
            <span className="display text-[64px] sm:text-[88px] leading-none text-lavender" role="img" aria-label={`${lights} lights, one for every ARMY who checked in today`}>
              {lights.toLocaleString("en-US")}
            </span>
            <span className="serif-i text-[20px] sm:text-[24px]">
              {lights === 1 ? "light" : "lights"}, one for every ARMY here today.
            </span>
          </div>
        </div>
      </section>

      {/* TODAY'S LINEUP — real cards arrive with Scopes 2–4 */}
      <section aria-label="Today in the Universe" className="mx-auto max-w-[1280px] px-4 sm:px-8 pb-16 flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="display text-[clamp(36px,5vw,64px)] leading-[0.95]">
            Today’s <span className="serif-i text-lavender">lineup</span>
          </h2>
          <span className="eyebrow text-muted">3 THINGS WAITING FOR YOU</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { href: "/song-wars", k: "SONG WARS", t: "Two songs. One light.", bg: "bg-paper text-night" },
            { href: "/trivia", k: "DAILY TRIVIA", t: "Five questions. One bead.", bg: "bg-rose text-night" },
            { href: "/polls", k: "SEALED POLLS", t: "Shape what we do next.", bg: "bg-blue text-night" },
          ].map((c) => (
            <Link key={c.href} href={c.href} className={`au-lift ${c.bg} rounded-[22px] p-5 min-h-[140px] flex flex-col justify-between no-underline`}>
              <span className="eyebrow">{c.k}</span>
              <span className="display text-[26px] leading-[0.95]">{c.t}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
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
              background: real ? "#B9A0F8" : "#3A3E58",
              boxShadow: real ? `0 0 ${d.size * 2 + 4}px #B9A0F8` : undefined,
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
      <div className="h-[280px] w-full rounded-[28px] bg-surface animate-pulse" />
    </div>
  );
}
