import Link from "next/link";
import { Suspense } from "react";
import { Marquee } from "@/components/chrome";
import { SiteHeader } from "@/components/landing/site-header";
import { StickColourProvider, StickOrb, StickTint } from "@/components/landing/stick-colour";
import { LightstickPlayground } from "@/components/landing/playground";
import { JoinForm } from "@/components/landing/join-form";
import { FanZone } from "@/components/landing/fan-zone";
import { Atmosphere, ShootingStars } from "@/components/landing/atmosphere";
import { getMemberStatus } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

const FEATURES = [
  { href: "/song-wars", no: "01 · SONG WARS", title: ["Two songs.", "One light."], body: "A bracket where every round is a face-off.", bg: "bg-[linear-gradient(150deg,#F28BC5,#F8C6E2_55%,#C4E1FF)] text-night", tilt: -1.5 },
  { href: "/trivia", no: "02 · DAILY TRIVIA", title: ["Five questions.", "One bead."], body: "Play daily to spell BORAHAE on your streak bracelet.", bg: "bg-[linear-gradient(150deg,#72B8FF,#C4E1FF_70%,#DCCBFF)] text-night", tilt: 1, offset: true },
  { href: "/polls", no: "03 · SEALED POLLS", title: ["Shape what", "we do next."], body: "Vote on fan projects. Only admins see the totals.", bg: "surface-community", tilt: -0.5 },
  { href: "/me", no: "04 · YOUR ARMY ID", title: ["A photocard", "that’s yours."], body: "Deco your toploader, build your lightstick, collect charms.", bg: "bg-surface border border-lavender/30 text-ink shadow-[0_16px_40px_rgb(182_154_255/0.16)]", tilt: 1.5, offset: true, dark: true },
];

export default function LandingPage() {
  return (
    <StickColourProvider>
      <div className="relative isolate min-h-dvh overflow-x-clip">
        <Atmosphere />
        <SiteHeader />

        {/* HERO POSTER */}
        <section id="top" className="relative mx-auto max-w-[1280px] px-4 sm:px-8 pt-6 sm:pt-10 pb-14 sm:pb-[72px] flex flex-col lg:flex-row lg:items-center gap-10">
          <ShootingStars />
          <div className="lg:flex-[999_1_600px] min-w-0 flex flex-col gap-6">
            <span className="rise eyebrow font-medium text-muted text-[11px] sm:text-[13px]">EST. BY ARMY, FOR ARMY ✦ FAN-MADE</span>
            <h1 className="m-0 leading-[0.82]">
              <span className="rise block display text-[clamp(80px,19vw,210px)] tracking-[-0.065em]" style={{ "--d": "0.08s" } as React.CSSProperties}>ARMY</span>
              <span style={{ "--d": "0.2s" } as React.CSSProperties} className="rise flex items-center gap-3 sm:gap-[18px] display text-[clamp(46px,11vw,132px)] tracking-[-0.055em]">
                <span className="serif-i">
                  <StickTint>a</StickTint>
                </span>
                UNIVERSE
              </span>
            </h1>
            <p className="rise m-0 serif-i text-[clamp(22px,2.6vw,34px)] leading-[1.2] max-w-[620px]" style={{ "--d": "0.34s" } as React.CSSProperties}>
              where every ARMY is a light, and every vote, answer and Borahae makes the universe brighter.
            </p>
            <div className="rise flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3.5" style={{ "--d": "0.46s" } as React.CSSProperties}>
              <Link href="#join" className="inline-flex items-center gap-3 min-h-[60px] pl-2 pr-6 rounded-full bg-ink text-night no-underline font-semibold text-[17px] shadow-[0_10px_30px_rgb(182_154_255/0.35)]">
                <StickOrb />
                Get your ARMY ID
              </Link>
              <Link href="/song-wars" className="inline-flex items-center justify-center min-h-[60px] px-6 rounded-full border border-line-3 no-underline font-semibold">
                Peek at Song Wars
              </Link>
            </div>
          </div>
          <div className="rise lg:flex-[1_1_380px] min-w-0 w-full max-w-[460px] mx-auto lg:mx-0" style={{ "--d": "0.3s" } as React.CSSProperties}>
            <LightstickPlayground />
          </div>
        </section>

        <Marquee text="SONG WARS ✦ DAILY TRIVIA ✦ SEALED POLLS ✦ CUSTOM LIGHTSTICKS ✦ PHOTOCARD IDS ✦ STREAK BRACELETS ✦ BORAHAE ✦" />

        {/* WHAT'S INSIDE */}
        <section aria-label="What's inside" className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-16 sm:pt-24 pb-10 flex flex-col gap-8">
          <h2 className="reveal display text-[clamp(40px,5.4vw,72px)] tracking-[-0.045em] leading-[0.95]">
            Inside the <span className="serif-i text-lavender">universe</span>
          </h2>
          <div className="reveal grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-start">
            {FEATURES.map((f) => (
              <Link
                key={f.href}
                href={f.href}
                className={`au-lift flex flex-col justify-between gap-6 min-h-[200px] sm:min-h-[300px] p-6 rounded-[22px] no-underline ${f.bg} ${f.offset ? "lg:mt-6" : ""}`}
                style={{ "--tilt": `${f.tilt}deg`, transform: `rotate(var(--tilt))` } as React.CSSProperties}
              >
                <span className={`eyebrow font-medium ${f.dark ? "text-lavender" : ""}`}>{f.no}</span>
                <span className="display text-[34px] sm:text-[40px] leading-[0.92]">
                  {f.title[0]}
                  <br />
                  {f.title[1]}
                </span>
                <span className={`text-[15px] leading-[1.45] ${f.dark ? "text-muted" : ""}`}>{f.body}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* JOIN */}
        <section id="join" className="reveal scroll-mt-4 mx-auto max-w-[1280px] px-4 sm:px-8 py-14 sm:py-[72px]">
          <Suspense fallback={<JoinForm />}>
            <JoinOrWelcome />
          </Suspense>
        </section>

        {/* FAN ZONE */}
        <section id="fanzone" className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-10 pb-20 sm:pb-24 flex flex-col gap-8">
          <h2 className="reveal display text-[clamp(40px,5.4vw,72px)] tracking-[-0.045em] leading-[0.95]">
            Fan <span className="serif-i text-rose">zone</span>
          </h2>
          <div className="reveal">
          <Suspense fallback={<FanZone />}>
            <SavedFanZone />
          </Suspense>
          </div>
        </section>

        <footer className="border-t border-line">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-6 flex flex-wrap justify-between gap-3 font-mono text-[11px] sm:text-[12px] text-muted">
            <span>FAN-MADE COMMUNITY · NOT AFFILIATED WITH BTS, BIGHIT MUSIC OR HYBE</span>
            <Suspense>
              <AdminFooterLink />
            </Suspense>
          </div>
        </footer>
      </div>
    </StickColourProvider>
  );
}

/** Signed-in members see a welcome-back card instead of the sign-up form. */
async function JoinOrWelcome() {
  const me = await getMemberStatus();
  if (!me) return <JoinForm />;
  return (
    <div className="rounded-[28px] bg-[linear-gradient(120deg,rgb(182_154_255/0.22),rgb(242_139_197/0.14))] border border-lavender/25 p-6 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
      <div className="flex flex-col gap-2">
        <span className="eyebrow text-muted">YOU ALREADY HAVE AN ARMY ID</span>
        <span className="display text-[32px] sm:text-[44px] leading-[0.95]">
          Welcome back, <span className="serif-i text-lavender">{me.nickname}</span>
        </span>
      </div>
      <Link href="/home" className="inline-flex items-center justify-center gap-3 min-h-14 pl-1.5 pr-6 rounded-full bg-ink text-night no-underline font-semibold">
        <StickOrb />
        Enter the universe
      </Link>
    </div>
  );
}

/** Signed-in members get their saved Borahae count and OT7 state. */
async function SavedFanZone() {
  const me = await getMemberStatus();
  if (!me) return <FanZone />;
  const supabase = await createClient();
  const { data } = await supabase.rpc("fan_zone_state");
  const s = data as { borahae_total: number; ot7_done: boolean } | null;
  return <FanZone saved={{ borahaeTotal: s?.borahae_total ?? 0, ot7Done: Boolean(s?.ot7_done) }} />;
}

async function AdminFooterLink() {
  const me = await getMemberStatus();
  if (me?.role !== "admin") return null;
  return <Link href="/admin">ADMIN</Link>;
}
