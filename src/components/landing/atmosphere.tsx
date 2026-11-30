import type { CSSProperties } from "react";

type Shot = { x: string; y: string; angle: string; len: number; cycle: string; delay: string };

// Each star waits most of its cycle, then streaks for under a second.
// Cycles are deliberately uneven so the rhythm never feels mechanical.
const SKY_SHOTS: Shot[] = [
  { x: "92%", y: "8%", angle: "-20deg", len: 170, cycle: "11s", delay: "1s" },
  { x: "70%", y: "-2%", angle: "-32deg", len: 130, cycle: "17s", delay: "6s" },
  { x: "104%", y: "38%", angle: "-14deg", len: 190, cycle: "23s", delay: "11s" },
  { x: "48%", y: "4%", angle: "-26deg", len: 110, cycle: "29s", delay: "17s" },
  { x: "100%", y: "62%", angle: "-18deg", len: 150, cycle: "19s", delay: "4s" },
];

const HERO_SHOTS: Shot[] = [
  { x: "78%", y: "6%", angle: "-22deg", len: 150, cycle: "9s", delay: "2.5s" },
  { x: "96%", y: "28%", angle: "-16deg", len: 170, cycle: "13s", delay: "6s" },
  { x: "55%", y: "2%", angle: "-30deg", len: 120, cycle: "15s", delay: "9.5s" },
  { x: "88%", y: "52%", angle: "-12deg", len: 140, cycle: "21s", delay: "13s" },
  { x: "36%", y: "0%", angle: "-36deg", len: 100, cycle: "18s", delay: "3.5s" },
];

function Shots({ shots }: { shots: Shot[] }) {
  return shots.map((s, i) => (
    <span
      key={i}
      className="shooting-star"
      style={
        { "--x": s.x, "--y": s.y, "--angle": s.angle, "--cycle": s.cycle, "--delay": s.delay, width: s.len } as CSSProperties
      }
    />
  ));
}

/** Page-wide living background, fixed to the viewport: three slow nebula
 *  clouds blending violet/pink/blue, three drifting star layers at different
 *  depths, two twinkling layers, and occasional shooting stars.
 *  Pure CSS, transform/opacity-only animations. */
export function Atmosphere() {
  return (
    <div aria-hidden className="atmo">
      <span className="nebula-blob nb-violet" />
      <span className="nebula-blob nb-pink" />
      <span className="nebula-blob nb-blue" />
      <span className="starfield sf-dust" />
      <span className="starfield sf-far" />
      <span className="starfield sf-near" />
      <span className="twinkle tw-a" />
      <span className="twinkle tw-b" />
      <Shots shots={SKY_SHOTS} />
    </div>
  );
}

/** Extra shooting stars across a hero. Place inside a `relative` section. */
export function ShootingStars() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
      <Shots shots={HERO_SHOTS} />
    </div>
  );
}
