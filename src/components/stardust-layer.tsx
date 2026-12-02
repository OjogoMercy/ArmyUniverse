"use client";

import { useEffect, useRef, useState } from "react";
import { STARDUST_ARRIVED, STARDUST_EVENT, type StardustDetail } from "@/lib/stardust";

const COLOURS = ["#B69AFF", "#F28BC5", "#DCCBFF", "#FFFFFF", "#72B8FF"];
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Fixed overlay that plays every Stardust award: a "+N ✨" that floats up
 *  from where it was earned, and particles that arc to the header pill.
 *  DOM nodes are created imperatively (no re-renders) and removed when done. */
export function StardustLayer() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onEarn = (e: Event) => {
      const root = layer.current;
      if (!root) return;
      const { amount, x, y } = (e as CustomEvent<StardustDetail>).detail;
      const target = document.querySelector("[data-stardust-target]")?.getBoundingClientRect();
      const calm = reduced();

      // "+5 ✨" floats up and fades.
      const tag = document.createElement("span");
      tag.className = "sd-float";
      tag.textContent = `+${amount} ✨`;
      tag.style.left = `${x}px`;
      tag.style.top = `${y}px`;
      root.appendChild(tag);
      tag
        .animate(
          calm
            ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }]
            : [
                { opacity: 0, transform: "translate(-50%, -30%) scale(0.7)" },
                { opacity: 1, transform: "translate(-50%, -90%) scale(1.1)", offset: 0.25 },
                { opacity: 0, transform: "translate(-50%, -260%) scale(1)" },
              ],
          { duration: 1300, easing: "cubic-bezier(.2,.7,.3,1)" },
        )
        .finished.finally(() => tag.remove());

      const arrive = () => window.dispatchEvent(new CustomEvent(STARDUST_ARRIVED, { detail: { amount } }));
      if (calm || !target) {
        setTimeout(arrive, calm ? 200 : 600);
        return;
      }

      // Particles burst out a little, then arc into the pill.
      const tx = target.left + target.width / 2;
      const ty = target.top + target.height / 2;
      const count = Math.min(14, 6 + amount);
      let last = 0;
      for (let i = 0; i < count; i++) {
        const p = document.createElement("i");
        p.className = "sd-particle";
        p.style.background = COLOURS[i % COLOURS.length];
        p.style.boxShadow = `0 0 8px ${COLOURS[i % COLOURS.length]}`;
        root.appendChild(p);
        const a = (i / count) * Math.PI * 2;
        const sx = x + Math.cos(a) * (28 + (i % 3) * 14);
        const sy = y + Math.sin(a) * (28 + (i % 3) * 14);
        const mx = (sx + tx) / 2 + (i % 2 ? 40 : -40);
        const my = Math.min(sy, ty) - 80;
        const delay = i * 35;
        const duration = 820 + (i % 4) * 60;
        last = Math.max(last, delay + duration);
        p.animate(
          [
            { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0 },
            { transform: `translate(${sx}px, ${sy}px) scale(1)`, opacity: 1, offset: 0.22 },
            { transform: `translate(${mx}px, ${my}px) scale(0.9)`, opacity: 1, offset: 0.6 },
            { transform: `translate(${tx}px, ${ty}px) scale(0.35)`, opacity: 0.3 },
          ],
          { duration, delay, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" },
        ).finished.finally(() => p.remove());
      }
      setTimeout(arrive, last - 120);
    };

    window.addEventListener(STARDUST_EVENT, onEarn);
    return () => window.removeEventListener(STARDUST_EVENT, onEarn);
  }, []);

  return <div ref={layer} aria-hidden className="fixed inset-0 z-[60] pointer-events-none overflow-hidden" />;
}

/** The Stardust number in the header pill. Counts up smoothly when particles
 *  land, and settles on the server's figure after it refreshes. */
export function StardustCount({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  const valueRef = useRef(value);
  const inflight = useRef(0);
  const raf = useRef(0);
  const span = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const animateTo = (to: number) => {
      cancelAnimationFrame(raf.current);
      const from = shownRef.current;
      if (to === from) return;
      const start = performance.now();
      const ms = reduced() ? 0 : 700;
      const step = (now: number) => {
        const t = ms ? Math.min(1, (now - start) / ms) : 1;
        const v = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
        shownRef.current = v;
        setShown(v);
        if (t < 1) raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    };

    const onStart = () => {
      inflight.current += 1;
    };
    const onArrive = (e: Event) => {
      const { amount } = (e as CustomEvent<{ amount: number }>).detail;
      inflight.current = Math.max(0, inflight.current - 1);
      // Whichever is higher: the server's refreshed total, or the optimistic one.
      animateTo(Math.max(valueRef.current, shownRef.current + amount));
      const pill = span.current?.closest("[data-stardust-target]");
      pill?.classList.remove("sd-pop");
      void (pill as HTMLElement | undefined)?.offsetWidth; // restart the animation
      pill?.classList.add("sd-pop");
    };

    // A server refresh with no celebration in flight: just glide to it.
    if (valueRef.current !== value) {
      valueRef.current = value;
      if (inflight.current === 0) animateTo(value);
    }

    window.addEventListener(STARDUST_EVENT, onStart);
    window.addEventListener(STARDUST_ARRIVED, onArrive);
    return () => {
      window.removeEventListener(STARDUST_EVENT, onStart);
      window.removeEventListener(STARDUST_ARRIVED, onArrive);
    };
  }, [value]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <span ref={span} className="tabular-nums">
      {shown.toLocaleString("en-US")}
    </span>
  );
}
