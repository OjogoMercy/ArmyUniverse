"use client";

import { useRef, useState, useTransition } from "react";
import { celebrateStardust } from "@/lib/stardust";
import { checkIn } from "@/app/actions/member";
import { Lightstick } from "@/components/art";
import { COLORS, REWARDS } from "@/lib/constants";

/** The daily check-in button under the Home photocard. */
export function RaiseLightstick({ checkedIn, streak }: { checkedIn: boolean; streak: number }) {
  const [pending, start] = useTransition();
  const [lit, setLit] = useState(checkedIn);
  const [msg, setMsg] = useState("");
  const btn = useRef<HTMLButtonElement>(null);

  const raise = () =>
    start(async () => {
      setLit(true);
      const r = await checkIn();
      if (!r.ok) {
        setLit(false);
        setMsg(r.error ?? "Something went wrong.");
        return;
      }
      setMsg(r.awarded > 0 ? `+${r.awarded} Stardust. Your light is in the universe.` : "");
      celebrateStardust(r.awarded, btn.current);
    });

  // A streak that reaches 3 or 7 today earns a bonus on top of the +5.
  const nextDay = streak + 1;
  const bonus = nextDay === 3 ? REWARDS.streak3 : nextDay === 7 ? REWARDS.streak7 : 0;

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <button
        ref={btn}
        type="button"
        onClick={raise}
        disabled={lit || pending}
        aria-pressed={lit}
        className={`inline-flex items-center justify-center gap-3 min-h-14 w-full sm:w-auto pl-2 pr-6 rounded-full font-semibold text-[16px] cursor-pointer disabled:cursor-default ${
          lit ? "bg-raised text-ink border border-lavender/60" : "bg-ink text-night"
        }`}
      >
        <span className={`w-11 h-11 rounded-full flex items-center justify-center ${lit ? "bg-night" : "bg-night"}`} aria-hidden>
          <span className={lit ? "au-raised" : ""}>
            <Lightstick color={COLORS.lavender} width={17} glow={lit ? "strong" : "soft"} />
          </span>
        </span>
        {lit ? "Your light is in the universe" : "Raise my lightstick"}
        {!lit && (
          <span className="font-mono text-[12px] font-semibold text-[#6B4FD0]">
            +{REWARDS.checkin + bonus}
          </span>
        )}
      </button>
      <p role="status" className="min-h-5 text-[13px] text-muted text-center">
        {msg || (!lit ? `Daily check-in${bonus ? ` · day ${nextDay} streak bonus +${bonus}` : ""}` : "")}
      </p>
    </div>
  );
}
