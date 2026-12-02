"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { HoloTilt } from "@/components/holo-tilt";

type Badge = { slug: string; name: string; how: string; earned: boolean; earned_at: string | null; progress: string | null };

const SEEN_KEY = "au-badges-seen";
const SHAPES = ["50%", "14px", "50% 50% 50% 8px", "50%"];
const FILLS = ["#B69AFF", "#72B8FF", "#F28BC5", "#FFFFFF"];

function readSeen(): string[] | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw ? (JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
}
function writeSeen(slugs: string[]) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(slugs));
  } catch {
    // storage unavailable (private mode etc.): badges just won't be marked new
  }
}

/** Charm bracelet: earned charms flip into view (staggered) the first time
 *  the grid scrolls into sight; charms earned since your last visit get a
 *  NEW tag and a shimmer. Earned charms tilt like collectible cards. */
export function BadgeGrid({ badges }: { badges: Badge[] }) {
  const list = useRef<HTMLUListElement>(null);
  const [shown, setShown] = useState(false);
  const [fresh, setFresh] = useState<string[]>([]);

  useEffect(() => {
    const node = list.current;
    if (!node) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const earned = badges.filter((b) => b.earned);
        const seen = readSeen();
        const recent = (b: Badge) => b.earned_at && Date.now() - new Date(b.earned_at).getTime() < 3 * 86_400_000;
        // First visit ever: only charms earned in the last few days count as new.
        setFresh(earned.filter((b) => (seen ? !seen.includes(b.slug) : recent(b))).map((b) => b.slug));
        setShown(true);
        writeSeen(earned.map((b) => b.slug));
      },
      { threshold: 0.15 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [badges]);

  let order = 0;
  return (
    <ul ref={list} className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[28px] p-3 sm:p-4 bg-lilac/[0.07] border border-lilac/15">
      {badges.map((b, i) => {
        const isNew = fresh.includes(b.slug);
        const icon = (
          <span
            aria-hidden
            className="w-14 h-14 flex items-center justify-center text-[22px]"
            style={{
              borderRadius: SHAPES[i % 4],
              background: b.earned ? FILLS[i % 4] : "transparent",
              border: b.earned ? "2px solid rgb(255 255 255 / 0.8)" : "2px dashed #5D5288",
              boxShadow: b.earned ? "0 6px 16px rgb(23 21 46 / 0.18)" : undefined,
              color: b.earned ? "#17152E" : "#5D5288",
            }}
          >
            ✦
          </span>
        );
        const text = (
          <>
            <span className={`relative text-[14px] font-semibold ${b.earned ? "" : "text-muted"}`}>{b.name}</span>
            <span className={`relative text-[12px] ${b.earned ? "text-ink-soft" : "text-muted"}`}>
              {b.how}
              {!b.earned && b.progress ? ` · ${b.progress}` : ""}
            </span>
          </>
        );
        if (!b.earned) {
          return (
            <li key={b.slug} className="rounded-2xl p-4 flex flex-col items-center text-center gap-2 border-2 border-dashed border-line-2">
              {icon}
              {text}
            </li>
          );
        }
        const idx = order++;
        return (
          <li
            key={b.slug}
            className={shown ? "badge-flip" : "badge-hidden"}
            style={{ "--i": idx } as CSSProperties}
          >
            <HoloTilt className="h-full rounded-2xl">
              <div className={`foil h-full rounded-2xl p-4 flex flex-col items-center text-center gap-2 ${isNew ? "shimmer" : ""}`}>
                {isNew && (
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-night text-ink font-mono text-[9px] font-semibold tracking-[0.1em]">NEW</span>
                )}
                {icon}
                {text}
              </div>
            </HoloTilt>
          </li>
        );
      })}
    </ul>
  );
}
