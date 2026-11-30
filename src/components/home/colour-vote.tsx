"use client";

import { useRef, useState, useTransition } from "react";
import { castColourVote } from "@/app/actions/member";
import { Lightstick } from "@/components/art";
import { universeColour, UNIVERSE_COLOURS } from "@/lib/community";

type Option = { id: string; label: string; slug: string };

/** "Sync next week's colour": tap a lightstick to vote; the pick previews
 *  on the universe above (via the --u-colour CSS variable). */
export function ColourVote({ options, myOption, current }: { options: Option[]; myOption: string | null; current: string }) {
  const [pick, setPick] = useState<string | null>(myOption);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const root = useRef<HTMLDivElement>(null);

  const vote = (o: Option) => {
    const prev = pick;
    setPick(o.slug);
    setErr("");
    // Preview on this section only (the universe card reads --u-colour).
    root.current?.closest<HTMLElement>("[data-universe-scope]")?.style.setProperty("--u-colour", universeColour(o.slug).hex);
    start(async () => {
      const r = await castColourVote(o.id);
      if (!r.ok) {
        setPick(prev);
        const scope = root.current?.closest<HTMLElement>("[data-universe-scope]");
        if (prev) scope?.style.setProperty("--u-colour", universeColour(prev).hex);
        else scope?.style.removeProperty("--u-colour");
        setErr(r.error ?? "That didn't work.");
      }
    });
  };

  const msg = pick
    ? `You voted ${universeColour(pick).name.toLowerCase()}. Previewing it above.`
    : `This week the universe glows ${universeColour(current).name.toLowerCase()}. Tap a lightstick to pick next week’s.`;

  return (
    <div ref={root} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <span className="text-[18px] font-semibold">Sync next week’s colour</span>
        <span className="text-[14px] text-muted" role="status">{err || msg}</span>
      </div>
      <div role="radiogroup" aria-label="Universe colour" className="grid grid-cols-5 gap-1.5 sm:gap-2" aria-busy={pending}>
        {options.map((o) => {
          const c = UNIVERSE_COLOURS.find((x) => x.slug === o.slug) ?? UNIVERSE_COLOURS[0];
          const on = pick === o.slug;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={c.name}
              onClick={() => vote(o)}
              className={`flex flex-col items-center gap-1.5 py-2.5 rounded-2xl border cursor-pointer ${on ? "border-ink bg-raised" : "border-line"}`}
            >
              <Lightstick color={c.hex} width={14} glow={on ? "strong" : "soft"} />
              <span className="font-mono text-[10px] sm:text-[11px] font-semibold">{c.short}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
