"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

/** Collectible-card hover: tilts toward the mouse and shows a holographic
 *  sheen that follows it. Mouse only (touch scrolling stays untouched);
 *  values are written as CSS variables, so there are no re-renders. */
export function HoloTilt({ children, className = "", max = 9 }: { children: ReactNode; className?: string; max?: number }) {
  const el = useRef<HTMLDivElement>(null);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !el.current) return;
    const r = el.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const s = el.current.style;
    s.setProperty("--ry", `${((px - 0.5) * 2 * max).toFixed(2)}deg`);
    s.setProperty("--rx", `${((0.5 - py) * 2 * max).toFixed(2)}deg`);
    s.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    s.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    el.current.classList.add("is-tilting");
  };
  const leave = () => {
    const n = el.current;
    if (!n) return;
    n.classList.remove("is-tilting");
    n.style.setProperty("--rx", "0deg");
    n.style.setProperty("--ry", "0deg");
  };

  return (
    <div ref={el} onPointerMove={move} onPointerLeave={leave} className={`holo-tilt ${className}`}>
      {children}
    </div>
  );
}
