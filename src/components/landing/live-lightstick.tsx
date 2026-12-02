"use client";

import { useEffect, useRef } from "react";
import { Lightstick } from "@/components/art";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The hero lightstick: always floats with a soft glow pulse. On desktop
 *  (fine pointer, motion allowed) it also leans toward the cursor and glows
 *  brighter as the cursor gets closer. Values ease in via rAF and are written
 *  as CSS variables, so React never re-renders on mouse move. */
export function LiveLightstick({ color }: { color: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || calm) return;

    const target = { x: 0, y: 0, g: 0 };
    const cur = { x: 0, y: 0, g: 0 };
    let raf = 0;

    const tick = () => {
      cur.x += (target.x - cur.x) * 0.08;
      cur.y += (target.y - cur.y) * 0.08;
      cur.g += (target.g - cur.g) * 0.06;
      el.style.setProperty("--lx", cur.x.toFixed(3));
      el.style.setProperty("--ly", cur.y.toFixed(3));
      el.style.setProperty("--lg", cur.g.toFixed(3));
      const settled =
        Math.abs(target.x - cur.x) < 0.002 && Math.abs(target.y - cur.y) < 0.002 && Math.abs(target.g - cur.g) < 0.002;
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 3; // the orb, not the handle
      target.x = clamp(((e.clientX - cx) / window.innerWidth) * 2.4, -1, 1);
      target.y = clamp(((e.clientY - cy) / window.innerHeight) * 2.4, -1, 1);
      target.g = clamp(1 - Math.hypot(e.clientX - cx, e.clientY - cy) / 520, 0, 1);
      kick();
    };
    const onLeave = () => {
      target.x = 0;
      target.y = 0;
      target.g = 0;
      kick();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className="live-stick">
      <span aria-hidden className="live-halo" style={{ background: `radial-gradient(closest-side, ${color}, transparent)`, transition: "background 0.5s ease" }} />
      <div className="live-tilt">
        <Lightstick color={color} width={80} detailed glow="strong" title="Glowing lightstick" className="au-stick-tx" />
      </div>
    </div>
  );
}
