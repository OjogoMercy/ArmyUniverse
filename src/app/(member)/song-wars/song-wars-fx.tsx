"use client";

import { useEffect, useState, type CSSProperties } from "react";

/* Song Wars event effects. All motion is CSS (see "Song Wars event" in
   globals.css) and is switched off under prefers-reduced-motion. */

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts a percentage up from 0 when it first appears (or changes). */
export function CountUp({ value, ms = 1100 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      if (reducedMotion()) return setShown(value);
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{shown}</>;
}

export type BurstSpec = { id: number; x: number; y: number; colours: string[] };

/** Star + spark burst for a cast vote. Position is in px inside a `relative` parent. */
export function VoteBurst({ burst }: { burst: BurstSpec }) {
  const pieces = 20;
  return (
    <span aria-hidden className="burst" style={{ left: burst.x, top: burst.y, "--c0": burst.colours[0] } as CSSProperties}>
      {Array.from({ length: pieces }, (_, i) => {
        const angle = (i / pieces) * Math.PI * 2 + (i % 2 ? 0.2 : 0);
        const dist = i % 3 === 0 ? 160 : i % 3 === 1 ? 118 : 80;
        return (
          <i
            key={i}
            className={i % 4 === 0 ? "star" : undefined}
            style={
              {
                "--dx": `${Math.round(Math.cos(angle) * dist)}px`,
                "--dy": `${Math.round(Math.sin(angle) * dist)}px`,
                "--c": burst.colours[i % burst.colours.length],
                animationDelay: `${(i % 3) * 25}ms`,
              } as CSSProperties
            }
          />
        );
      })}
    </span>
  );
}

// Deterministic so the server and browser render the same confetti.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const CONFETTI_COLOURS = ["#F28BC5", "#72B8FF", "#B69AFF", "#F5F0FF", "#DCCBFF", "#FFD27A"];

/** One shower of confetti over its `relative` parent. */
export function Confetti({ count = 44, seed = 7 }: { count?: number; seed?: number }) {
  const rnd = seeded(seed);
  return (
    <span aria-hidden className="confetti">
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--l": `${(rnd() * 100).toFixed(1)}%`,
              "--w": `${(5 + rnd() * 5).toFixed(1)}px`,
              "--c": CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
              "--t": `${(2.2 + rnd() * 1.8).toFixed(2)}s`,
              "--d": `${(rnd() * 0.9).toFixed(2)}s`,
              "--sx": `${Math.round((rnd() - 0.5) * 140)}px`,
              "--r": `${Math.round(360 + rnd() * 540) * (rnd() > 0.5 ? 1 : -1)}deg`,
              borderRadius: i % 3 === 0 ? "50%" : "2px",
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

/** Connector lines between one bracket round (n matches) and the next.
 *  An arm lights up once its match has a winner; the line into the next
 *  match lights when both feeders are decided. Lit lines draw themselves in. */
export function BracketLinks({ decided, delay = 0 }: { decided: boolean[]; delay?: number }) {
  const n = decided.length;
  const y = (i: number) => ((i + 0.5) / n) * 100;
  const pairs = Math.max(1, Math.floor(n / 2));
  const paths: { d: string; lit: boolean }[] = [];
  if (n === 1) {
    paths.push({ d: `M0 50 H100`, lit: decided[0] });
  } else {
    for (let k = 0; k < pairs; k++) {
      const a = y(2 * k);
      const b = y(2 * k + 1);
      const mid = (a + b) / 2;
      paths.push({ d: `M0 ${a} H50 V${mid}`, lit: decided[2 * k] });
      paths.push({ d: `M0 ${b} H50 V${mid}`, lit: decided[2 * k + 1] });
      paths.push({ d: `M50 ${mid} H100`, lit: decided[2 * k] && decided[2 * k + 1] });
    }
  }
  return (
    <svg aria-hidden className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
      {paths.map((p, i) => (
        <path key={`b${i}`} d={p.d} className="bk-line" vectorEffect="non-scaling-stroke" />
      ))}
      {paths.map((p, i) =>
        p.lit ? (
          <path
            key={`l${i}`}
            d={p.d}
            pathLength={1}
            className="bk-lit"
            vectorEffect="non-scaling-stroke"
            style={{ animationDelay: `${delay + (i % 3) * 0.12}s` }}
          />
        ) : null,
      )}
    </svg>
  );
}
