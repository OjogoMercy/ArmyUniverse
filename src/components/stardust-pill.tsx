import Link from "next/link";
import { getMemberStatus } from "@/lib/dal";
import { COLORS, levelInfo, nextLevel } from "@/lib/constants";
import { Lightstick } from "./art";
import { Avatar } from "./avatar";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { StardustCount } from "./stardust-layer";

/** Header pill: lightstick + nickname + level + Stardust, with a ring
 *  showing progress to the next level (PRD §9.6 compact version). */
export async function StardustPill() {
  if (!isSupabaseConfigured()) {
    return (
      <span className="font-mono text-[11px] text-rose border border-rose/40 rounded-full px-3 py-1.5">
        SUPABASE NOT CONNECTED
      </span>
    );
  }
  const me = await getMemberStatus();
  if (!me) {
    return (
      <Link href="/login" className="font-mono text-[12px] font-semibold tracking-[0.06em] px-3 py-2 no-underline">
        LOG IN
      </Link>
    );
  }

  const lvl = levelInfo(me.level);
  const next = nextLevel(me.level);
  const progress = next ? (me.lifetime_stardust - lvl.min) / (next.min - lvl.min) : 1;
  const C = 2 * Math.PI * 17;

  return (
    <Link
      href="/me"
      data-stardust-target
      className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-line bg-surface no-underline"
      aria-label={`${me.nickname}, ${lvl.name}, ${me.lifetime_stardust} Stardust${
        next ? `, ${next.min - me.lifetime_stardust} to ${next.name}` : ""
      }`}
    >
      <span className="relative w-10 h-10 flex items-center justify-center" aria-hidden>
        <svg viewBox="0 0 40 40" width="40" height="40" className="absolute inset-0 -rotate-90">
          <circle cx="20" cy="20" r="17" fill="none" stroke={COLORS.line} strokeWidth="2.5" />
          <circle
            cx="20"
            cy="20"
            r="17"
            fill="none"
            stroke={COLORS.lavender}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - Math.min(1, Math.max(0, progress)))}
            style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)" }}
          />
        </svg>
        {me.avatar_path ? (
          <Avatar avatarPath={me.avatar_path} planet={me.planet} nickname={me.nickname} size={30} />
        ) : (
          <Lightstick color={COLORS.lavender} width={11} />
        )}
      </span>
      <span className="hidden sm:inline font-mono text-[12px] font-semibold tracking-[0.06em] uppercase max-w-[14ch] truncate">
        {me.nickname}
      </span>
      <span className="font-mono text-[12px] font-semibold text-lavender whitespace-nowrap">
        {lvl.emoji} ✦ <StardustCount value={me.lifetime_stardust} />
      </span>
    </Link>
  );
}

export function StardustPillSkeleton() {
  return <span className="block w-28 sm:w-48 h-12 rounded-full bg-surface border border-line animate-pulse" aria-hidden />;
}
