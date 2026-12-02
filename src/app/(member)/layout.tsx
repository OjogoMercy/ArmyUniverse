import { Suspense } from "react";
import { Logo, Footer } from "@/components/chrome";
import { BottomTabs, DesktopNav } from "@/components/member-nav";
import { StardustPill, StardustPillSkeleton } from "@/components/stardust-pill";
import { AdminLink } from "@/components/admin-link";
import { StardustLayer } from "@/components/stardust-layer";
import { LevelUpCelebration } from "@/components/level-up-celebration";
import { getMemberStatus } from "@/lib/dal";
import { levelInfo } from "@/lib/constants";

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="au-stars min-h-dvh flex flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 bg-[#1a1735]/75 backdrop-blur-md border-b border-line">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Logo href="/home" />
          <div className="flex items-center gap-3">
            <DesktopNav />
            <Suspense fallback={null}>
              <AdminLink />
            </Suspense>
            <Suspense fallback={<StardustPillSkeleton />}>
              <StardustPill />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <div className="pb-tabbar">
        <Footer />
      </div>
      <BottomTabs />
      <StardustLayer />
      <Suspense fallback={null}>
        <LevelUpGate />
      </Suspense>
    </div>
  );
}

/** Plays the level-up celebration on whichever member page is open the
 *  first time a new level is reached (until it's acknowledged). */
async function LevelUpGate() {
  const me = await getMemberStatus();
  if (!me || me.level <= me.level_seen) return null;
  const from = levelInfo(Math.max(1, Math.min(me.level_seen, me.level - 1)));
  const to = levelInfo(me.level);
  return (
    <LevelUpCelebration
      key={to.level}
      from={{ level: from.level, emoji: from.emoji, name: from.name }}
      to={{ level: to.level, emoji: to.emoji, name: to.name, unlock: to.unlock }}
    />
  );
}
