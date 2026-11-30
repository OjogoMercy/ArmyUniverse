"use client";

import { useTransition } from "react";
import { acknowledgeLevelUp } from "@/app/actions/member";

/** In-page level-up moment (not a notification). Shown once per level. */
export function LevelUpMoment({ emoji, name, unlock }: { emoji: string; name: string; unlock: string }) {
  const [pending, start] = useTransition();
  return (
    <section
      role="status"
      aria-label="Level up"
      className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-5"
    >
      <div className="relative overflow-hidden rounded-[22px] bg-lavender text-night p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="text-[44px] leading-none au-glow" aria-hidden>{emoji}</span>
          <div className="flex flex-col">
            <span className="eyebrow">LEVEL UP ✦ NEW ON YOUR JOURNEY</span>
            <span className="display text-[28px] sm:text-[34px] leading-none">You’re now {name}</span>
            <span className="text-[14px] mt-1">Unlocked: {unlock}</span>
          </div>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(() => acknowledgeLevelUp())}
          className="min-h-12 px-6 rounded-full bg-night text-ink font-semibold cursor-pointer"
        >
          Borahae ✦
        </button>
      </div>
    </section>
  );
}
