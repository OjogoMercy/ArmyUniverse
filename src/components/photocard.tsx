import Image from "next/image";
import { Planet } from "./art";
import { planetBySlug } from "@/lib/constants";

type PhotocardProps = {
  nickname: string;
  planet: string;
  subtitle: string;
  tagLeft?: string;
  tagRight?: string;
  holo?: boolean;
  size?: "lg" | "md" | "sm";
  /** Profile picture URL; the planet art is shown when absent. */
  photoUrl?: string | null;
};

const SIZES = {
  lg: { w: 260, h: 402, art: 170, name: 28, sub: 18, pad: 18 },
  md: { w: 220, h: 340, art: 140, name: 24, sub: 16, pad: 16 },
  sm: { w: 120, h: 186, art: 72, name: 14, sub: 11, pad: 10 },
} as const;

/** The ARMY ID photocard (inside its toploader frame). */
export function Photocard({
  nickname,
  planet,
  subtitle,
  tagLeft = "AU · PC",
  tagRight,
  holo = true,
  size = "lg",
  photoUrl = null,
}: PhotocardProps) {
  const p = planetBySlug(planet);
  const s = SIZES[size];
  return (
    <div
      className={`${holo ? "au-holo" : ""} rounded-[14px] bg-surface flex flex-col justify-between shrink-0`}
      style={{ width: s.w, height: s.h, padding: s.pad }}
    >
      <div
        className="flex justify-between gap-2 font-mono tracking-[0.08em] text-muted whitespace-nowrap"
        style={{ fontSize: size === "sm" ? 8 : 11 }}
      >
        {size !== "sm" && <span>{tagLeft}</span>}
        {tagRight && <span className="truncate">{tagRight}</span>}
      </div>
      {photoUrl ? (
        <div className="relative flex-1 my-2 rounded-[10px] overflow-hidden">
          <Image src={photoUrl} alt={`${nickname}’s profile picture`} fill sizes={`${s.w}px`} className="object-cover" />
          <span className="absolute right-1.5 bottom-1.5 rounded-full bg-night/80 p-0.5" aria-hidden>
            <Planet c1={p.c1} c2={p.c2} size={size === "sm" ? 16 : 28} outline={false} />
          </span>
        </div>
      ) : (
        <div className="flex justify-center items-center flex-1">
          <Planet c1={p.c1} c2={p.c2} size={s.art} outline={false} shine />
        </div>
      )}
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="display leading-tight [overflow-wrap:anywhere]" style={{ fontSize: s.name }}>
          {nickname}
        </span>
        <span className="serif-i text-muted" style={{ fontSize: s.sub }}>
          {subtitle}
        </span>
      </div>
    </div>
  );
}

export function Toploader({
  children,
  tilt = 3,
  className = "",
}: {
  children: React.ReactNode;
  tilt?: number;
  className?: string;
}) {
  return (
    <div
      className={`relative p-3 rounded-[22px] border-[1.5px] border-ink/40 bg-ink/5 ${className}`}
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      {children}
    </div>
  );
}
