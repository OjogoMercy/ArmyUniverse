import Link from "next/link";
import { Lightstick } from "./art";
import { COLORS } from "@/lib/constants";

export function Logo({ href = "/", color = COLORS.lavender }: { href?: string; color?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 no-underline" aria-label="Army Universe home">
      <Lightstick color={color} width={16} />
      <span className="display text-[18px] sm:text-[20px] tracking-[-0.02em]">ARMY UNIVERSE</span>
    </Link>
  );
}

export function Marquee({ text, tone = "lavender", tilt = true }: { text: string; tone?: "lavender" | "night"; tilt?: boolean }) {
  const toneClass =
    tone === "lavender"
      ? "bg-[linear-gradient(90deg,#B69AFF,#DCCBFF_35%,#F6C8E3_70%,#BFE0FF)] text-night"
      : "bg-white/[0.04] text-lilac border-y border-line";
  return (
    <div aria-hidden className={`overflow-hidden ${toneClass} ${tilt ? "-rotate-[1.2deg] -mx-10" : ""}`}>
      <div className="au-mq py-2.5 sm:py-3 font-display font-extrabold text-[16px] sm:text-[22px] whitespace-nowrap">
        <span className="pr-10">{text}</span>
        <span className="pr-10">{text}</span>
      </div>
    </div>
  );
}

export function Footer({ note }: { note?: string }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-6 flex flex-wrap justify-between gap-3 font-mono text-[11px] sm:text-[12px] text-muted">
        <span>FAN-MADE COMMUNITY · NOT AFFILIATED WITH BTS, BIGHIT MUSIC OR HYBE</span>
        {note && <span>{note}</span>}
      </div>
    </footer>
  );
}

/** Pill button styles shared across the site. */
export const btn = {
  primary:
    "inline-flex items-center justify-center gap-3 min-h-12 px-6 rounded-full bg-ink text-night font-semibold no-underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
  dark:
    "inline-flex items-center justify-center gap-3 min-h-12 px-6 rounded-full bg-night text-ink font-semibold no-underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
  ghost:
    "inline-flex items-center justify-center min-h-12 px-6 rounded-full border border-line-3 text-ink font-semibold no-underline cursor-pointer disabled:opacity-50",
  lavender:
    "inline-flex items-center justify-center gap-2 min-h-11 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
};

/** The round lightstick "orb" that leads primary CTAs in the design. */
export function CtaOrb({ color, bg = "bg-night" }: { color: string; bg?: string }) {
  return (
    <span aria-hidden className={`w-11 h-11 rounded-full ${bg} flex items-center justify-center shrink-0`}>
      <Lightstick color={color} width={17} glow="soft" />
    </span>
  );
}
