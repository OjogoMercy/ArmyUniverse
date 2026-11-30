"use client";

import { useState } from "react";
import { LIGHTSTICK_COLOURS } from "@/lib/constants";
import { Lightstick, MiniStick } from "@/components/art";
import { useStickColour } from "./stick-colour";

/** "Your lightstick" playground from the landing hero. Local state only. */
export function LightstickPlayground() {
  const { key, hex, setKey } = useStickColour();
  const [wave, setWave] = useState(false);

  return (
    <div className="relative flex flex-col items-center gap-5 sm:gap-6 px-5 sm:px-6 pt-8 pb-6 rounded-[28px] bg-[linear-gradient(160deg,rgb(58_46_104/0.75),rgb(41_32_74/0.6))] border border-lilac/15 shadow-[0_24px_60px_rgb(12_10_30/0.45)] backdrop-blur-sm">
      <svg
        className="au-spin absolute -right-3 -top-6 sm:-right-6 sm:-top-9 w-20 h-20 sm:w-[110px] sm:h-[110px]"
        viewBox="0 0 140 140"
        aria-hidden
      >
        <defs>
          <path id="mn-stamp" d="M70,70 m-52,0 a52,52 0 1,1 104,0 a52,52 0 1,1 -104,0" />
        </defs>
        <circle cx="70" cy="70" r="68" fill="#F28BC5" />
        <text fontFamily="var(--font-jetbrains), monospace" fontSize="11" fontWeight="600" letterSpacing="3.2" fill="#17152E">
          <textPath href="#mn-stamp">TAP · PICK A COLOUR · START THE WAVE · </textPath>
        </text>
        <path d="M70 50 L75 65 L90 70 L75 75 L70 90 L65 75 L50 70 L65 65 Z" fill="#17152E" />
      </svg>

      <span className="self-start eyebrow text-muted">Your lightstick</span>

      <div className="au-glow">
        <Lightstick color={hex} width={80} detailed glow="strong" title="Glowing lightstick" />
      </div>

      <div role="group" aria-label="Lightstick colour" className="flex flex-wrap justify-center gap-2">
        {LIGHTSTICK_COLOURS.map((c) => {
          const on = c.key === key;
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={on}
              onClick={() => setKey(c.key)}
              className="inline-flex items-center gap-2 min-h-11 px-3.5 rounded-full bg-transparent font-mono text-[12px] font-semibold tracking-[0.08em] cursor-pointer"
              style={{ border: `1.5px solid ${on ? "#F5F0FF" : "#393160"}` }}
            >
              <span aria-hidden className="w-3.5 h-3.5 rounded-full" style={{ background: c.hex, boxShadow: `0 0 10px ${c.hex}` }} />
              {c.label.toUpperCase()}
            </button>
          );
        })}
      </div>

      <div
        aria-hidden
        className={`self-stretch flex justify-between items-end h-14 pt-3 px-1 border-t border-line ${wave ? "au-wave" : ""}`}
      >
        {Array.from({ length: 16 }, (_, i) => (
          <MiniStick
            key={i}
            color={hex}
            className={`au-stick ${i >= 10 ? "hidden min-[400px]:block" : ""}`}
            style={{ animationDelay: `${(i * 0.09).toFixed(2)}s` }}
          />
        ))}
      </div>

      <button
        type="button"
        aria-pressed={wave}
        onClick={() => setWave((w) => !w)}
        className="self-stretch min-h-12 rounded-full bg-ink text-night font-semibold text-[15px] cursor-pointer"
      >
        {wave ? "Stop the wave" : "Start the purple ocean wave"}
      </button>
    </div>
  );
}
