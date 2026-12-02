"use client";

import { useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { acknowledgeLevelUp } from "@/app/actions/member";

type Lvl = { level: number; emoji: string; name: string; unlock?: string };

/** Screen-wide level-up moment (~2.6s), shown once per new level on any
 *  member page: the screen dims, the old badge appears wrapped in purple-pink
 *  energy, flips into the new badge, the new level and unlock rise in, and
 *  Stardust sparks disperse. Dismissing records the level as seen. */
export function LevelUpCelebration({ from, to }: { from: Lvl; to: Lvl }) {
  const [open, setOpen] = useState(true);
  const [, start] = useTransition();
  const btn = useRef<HTMLButtonElement>(null);
  const done = useRef(false);

  const close = () => {
    if (done.current) return;
    done.current = true;
    setOpen(false);
    start(() => acknowledgeLevelUp());
  };

  useEffect(() => {
    btn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // close is stable enough for a one-shot overlay
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;
  const sparks = 24;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="lvl-title" className="lvl-overlay fixed inset-0 z-[70] flex items-center justify-center p-6">
      <div className="lvl-dim absolute inset-0" onClick={close} aria-hidden />
      <div className="relative flex flex-col items-center text-center gap-3 max-w-[420px]">
        <div className="lvl-stage relative w-36 h-36 sm:w-40 sm:h-40 mb-4">
          <span aria-hidden className="lvl-energy" />
          <span aria-hidden className="lvl-aura" />
          <span aria-hidden className="lvl-flash" />
          <span aria-hidden className="lvl-badge lvl-old">{from.emoji}</span>
          <span aria-hidden className="lvl-badge lvl-new">{to.emoji}</span>
          <span aria-hidden className="lvl-sparks">
            {Array.from({ length: sparks }, (_, i) => {
              const a = (i / sparks) * Math.PI * 2;
              const d = 110 + (i % 3) * 45;
              return (
                <i
                  key={i}
                  style={
                    {
                      "--dx": `${Math.round(Math.cos(a) * d)}px`,
                      "--dy": `${Math.round(Math.sin(a) * d)}px`,
                      "--c": ["#B69AFF", "#F28BC5", "#FFFFFF", "#DCCBFF"][i % 4],
                      animationDelay: `${1.55 + (i % 4) * 0.03}s`,
                    } as CSSProperties
                  }
                />
              );
            })}
          </span>
        </div>
        <span className="lvl-text eyebrow text-lilac" style={{ "--d": "1.8s" } as CSSProperties}>
          LEVEL UP ✦ LEVEL {to.level}
        </span>
        <h2 id="lvl-title" className="lvl-text display text-[40px] sm:text-[52px] leading-[0.95]" style={{ "--d": "1.95s" } as CSSProperties}>
          You’re now <span className="serif-i text-rose">{to.name}</span>
        </h2>
        {to.unlock && (
          <p className="lvl-text text-[16px] text-ink/90" style={{ "--d": "2.1s" } as CSSProperties}>
            <span className="lvl-unlock">Unlocked: {to.unlock}</span>
          </p>
        )}
        <button
          ref={btn}
          type="button"
          onClick={close}
          className="lvl-text mt-3 min-h-12 px-7 rounded-full bg-ink text-night font-semibold cursor-pointer"
          style={{ "--d": "2.3s" } as CSSProperties}
        >
          Borahae ✦
        </button>
      </div>
    </div>
  );
}
