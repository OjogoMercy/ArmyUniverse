"use client";

import { useRef, useState } from "react";
import { HEART_PATH } from "@/components/art";
import { useStickColour } from "./stick-colour";

// Star positions as % of a 560×240 box so the constellation scales to
// any width (the design used fixed pixels, which overflow on phones).
const STARS = [
  [52, 172],
  [122, 92],
  [212, 142],
  [292, 62],
  [372, 132],
  [452, 82],
  [512, 192],
].map(([x, y]) => ({ left: (x / 560) * 100, top: (y / 240) * 100 }));

/** Fan Zone: Light up OT7 + Send a Borahae. Local only for now; saving
 *  to the member's profile (OT7 Keeper, Borahae Bringer) is Scope 5. */
export function FanZone() {
  const { hex } = useStickColour();
  const [lit, setLit] = useState<boolean[]>(() => Array(7).fill(false));
  const [sent, setSent] = useState(0);
  const [hearts, setHearts] = useState<{ id: number; left: number }[]>([]);
  const nextId = useRef(0);
  const litCount = lit.filter(Boolean).length;

  const sendBorahae = () => {
    const id = ++nextId.current;
    setSent((n) => n + 1);
    setHearts((h) => [...h.slice(-7), { id, left: 20 + Math.round(Math.random() * 90) }]);
    setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 1200);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5">
      <div className="lg:flex-[2_1_540px] min-w-0 rounded-[28px] bg-deep border border-line p-5 sm:p-7 flex flex-col gap-3.5">
        <div className="flex items-baseline justify-between flex-wrap gap-2">
          <span className="display text-[24px] sm:text-[28px] tracking-[-0.03em]">Light up OT7</span>
          <span className="font-mono text-[13px] tracking-[0.08em]" style={{ color: hex }}>
            {litCount} / 7 STARS
          </span>
        </div>
        <div className="relative w-full max-w-[560px] self-center aspect-[560/240]">
          <svg viewBox="0 0 560 240" className="absolute inset-0 w-full h-full" aria-hidden>
            <polyline
              points="52,172 122,92 212,142 292,62 372,132 452,82 512,192"
              fill="none"
              stroke="#F2EFEA"
              strokeOpacity="0.3"
              strokeWidth="1.5"
              strokeDasharray="4 6"
            />
          </svg>
          {STARS.map((s, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={lit[i]}
              aria-label={`Star ${i + 1}`}
              onClick={() => setLit((l) => l.map((v, k) => (k === i ? !v : v)))}
              className="absolute w-12 h-12 sm:w-[60px] sm:h-[60px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-transparent flex items-center justify-center cursor-pointer"
              style={{ left: `${s.left}%`, top: `${s.top}%` }}
            >
              <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-10 sm:h-10" aria-hidden style={{ filter: lit[i] ? `drop-shadow(0 0 10px ${hex})` : undefined }}>
                <path
                  d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z"
                  fill={lit[i] ? hex : "transparent"}
                  stroke="#F2EFEA"
                  strokeOpacity="0.7"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ))}
        </div>
        <p role="status" className="min-h-[30px] serif-i text-[22px] sm:text-[26px] text-rose">
          {litCount === 7 ? "OT7, complete. Borahae." : ""}
        </p>
      </div>

      <div className="lg:flex-[1_1_300px] min-w-0 rounded-[28px] bg-rose text-night p-5 sm:p-7 flex flex-col items-center gap-3.5 text-center">
        <span className="self-stretch text-left display text-[24px] sm:text-[28px] tracking-[-0.03em]">Send a Borahae</span>
        <span className="self-stretch text-left serif-i text-[20px]">i purple you, to the whole universe.</span>
        <div className="relative w-[140px] h-[150px] flex items-end justify-center">
          {hearts.map((h) => (
            <svg key={h.id} viewBox="0 0 24 24" width="24" height="24" aria-hidden className="au-heart absolute bottom-[90px]" style={{ left: h.left }}>
              <path d={HEART_PATH} fill="#10111B" />
            </svg>
          ))}
          <button
            type="button"
            onClick={sendBorahae}
            aria-label="Send a Borahae"
            className="w-[116px] h-[116px] rounded-full bg-night flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <svg viewBox="0 0 24 24" width="56" height="56" aria-hidden>
              <path d={HEART_PATH} fill="#E9A7C7" />
            </svg>
          </button>
        </div>
        <span className="display text-[48px] leading-none" aria-live="polite">{sent}</span>
        <span className="eyebrow">SENT BY YOU</span>
      </div>
    </div>
  );
}
