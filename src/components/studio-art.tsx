import { Planet } from "./art";
import { Photocard } from "./photocard";

export const ORBS = [
  { slug: "lavender", name: "Lavender", short: "LAV", hex: "#B69AFF" },
  { slug: "rose", name: "Soft rose", short: "ROSE", hex: "#F28BC5" },
  { slug: "blue", name: "Electric blue", short: "BLUE", hex: "#72B8FF" },
  { slug: "ivory", name: "Warm ivory", short: "IVORY", hex: "#F5F0FF" },
  { slug: "white", name: "Starlight", short: "WHITE", hex: "#FFFFFF" },
  { slug: "moon-silver", name: "Moon silver", short: "SILVER", hex: "#AAA1C4" },
] as const;

export const CHARMS = [
  { slug: "sparkle", name: "Sparkle", d: "M60 38 L65 55 L82 60 L65 65 L60 82 L55 65 L38 60 L55 55 Z" },
  { slug: "heart", name: "Heart", d: "M60 80 C44 69 38 62 38 54 A11 11 0 0 1 60 48 A11 11 0 0 1 82 54 C82 62 76 69 60 80 Z" },
  { slug: "star", name: "Star", d: "M60 38 L66 54 L83 54 L69 64 L74 81 L60 71 L46 81 L51 64 L37 54 L54 54 Z" },
  { slug: "moon", name: "Moon", d: "M68 38 A23 23 0 1 0 82 72 A18 18 0 1 1 68 38 Z" },
] as const;

export const EFFECTS = [
  { slug: "orbit-ring", name: "Orbit ring" },
  { slug: "halo", name: "Halo" },
  { slug: "cosmic", name: "Cosmic" },
] as const;

export const STICKERS = [
  { slug: "tape", label: "WASHI TAPE", colour: "#F28BC5" },
  { slug: "heart", label: "♥ HEART", colour: "#F5F0FF" },
  { slug: "word", label: "BORAHAE", colour: "#B69AFF" },
  { slug: "star", label: "✦ STAR", colour: "#72B8FF" },
  { slug: "planet", label: "PLANET", colour: "#F5F0FF" },
  { slug: "seven", label: "“7” BADGE", colour: "#F5F0FF" },
] as const;

export function orbHex(slug: string) {
  return ORBS.find((o) => o.slug === slug)?.hex ?? ORBS[0].hex;
}

/** The customised lightstick: orb colour, charm inside the orb, effect. */
export function StudioLightstick({ orb, charm, effect, size = 120, title }: { orb: string; charm: string; effect: string | null; size?: number; title?: string }) {
  const hex = orbHex(orb);
  const c = CHARMS.find((x) => x.slug === charm) ?? CHARMS[1];
  return (
    <svg viewBox="0 0 120 240" width={size} height={size * 2} role="img" aria-label={title ?? "Your lightstick"} className="au-stick-tx" style={{ filter: `drop-shadow(0 0 18px ${hex})` }}>
      {effect === "halo" && <circle cx="60" cy="60" r="56" fill="none" stroke={hex} strokeOpacity="0.5" strokeWidth="6" className="au-glow" />}
      {effect === "cosmic" && (
        <g fill="#FFFFFF" className="au-twinkle">
          {[[10, 20], [108, 30], [16, 96], [104, 92], [60, 4]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 5} L${x + 1.5} ${y - 1.5} L${x + 5} ${y} L${x + 1.5} ${y + 1.5} L${x} ${y + 5} L${x - 1.5} ${y + 1.5} L${x - 5} ${y} L${x - 1.5} ${y - 1.5} Z`} />
          ))}
        </g>
      )}
      <circle cx="60" cy="60" r="44" fill={hex} stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="2" />
      <ellipse cx="44" cy="42" rx="11" ry="7" fill="#FFFFFF" opacity="0.45" transform="rotate(-30 44 42)" />
      <path d={c.d} fill="#FFFFFF" />
      {effect === "orbit-ring" && <ellipse cx="60" cy="62" rx="58" ry="14" fill="none" stroke="#F5F0FF" strokeOpacity="0.85" strokeWidth="2.5" transform="rotate(-16 60 62)" />}
      <rect x="38" y="104" width="44" height="18" rx="7" fill="#4A4072" />
      <rect x="45" y="120" width="30" height="110" rx="12" fill="#2A2350" stroke="#5D5288" />
      <rect x="55" y="140" width="10" height="26" rx="5" fill={hex} />
    </svg>
  );
}

/** Photocard in its toploader with stickers, holo and the ARMY Star frame. */
export function DecoratedCard({
  nickname,
  planet,
  subtitle,
  tagRight,
  photoUrl,
  stickers,
  holo,
  frame,
}: {
  nickname: string;
  planet: string;
  subtitle: string;
  tagRight: string;
  photoUrl: string | null;
  stickers: string[];
  holo: boolean;
  frame: string | null;
}) {
  const has = (s: string) => stickers.includes(s);
  const starFrame = frame === "army-star";
  return (
    <div className="relative">
      <div
        className="relative p-3 rounded-[22px] border-[1.5px] border-ink/40 bg-ink/5 rotate-2"
        style={starFrame ? { background: "linear-gradient(135deg,#F7E7A8,#B69AFF 45%,#F28BC5)", borderColor: "transparent" } : undefined}
      >
        {has("tape") && <span aria-hidden className="absolute -top-3 left-1/2 -translate-x-1/2 w-[110px] h-[24px] bg-rose/80 -rotate-6 z-10" />}
        <Photocard nickname={nickname} planet={planet} subtitle={subtitle} tagRight={tagRight} photoUrl={photoUrl} holo={holo} size="md" />
        {starFrame && (
          <span aria-hidden className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-night text-[#F7E7A8] font-mono text-[10px] font-semibold tracking-[0.1em]">
            🌟 ARMY STAR
          </span>
        )}
      </div>
      {has("heart") && (
        <span aria-hidden className="absolute -left-3 top-16 w-11 h-11 rounded-full bg-ink flex items-center justify-center -rotate-12 shadow-lg">
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6C19 16.5 12 21 12 21z" fill="#F28BC5" /></svg>
        </span>
      )}
      {has("star") && (
        <svg aria-hidden viewBox="0 0 24 24" width="40" height="40" className="absolute -right-4 top-6 rotate-12" style={{ filter: "drop-shadow(0 0 8px #72B8FF)" }}>
          <path d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z" fill="#72B8FF" />
        </svg>
      )}
      {has("word") && (
        <span aria-hidden className="absolute -right-5 bottom-24 px-2.5 py-1 rounded-lg bg-lavender text-night font-mono text-[11px] font-bold tracking-[0.12em] rotate-6">BORAHAE</span>
      )}
      {has("planet") && (
        <span aria-hidden className="absolute -left-4 bottom-10 -rotate-6">
          <Planet c1="#72B8FF" c2="#F28BC5" size={48} />
        </span>
      )}
      {has("seven") && (
        <span aria-hidden className="absolute right-6 -bottom-4 w-11 h-11 rounded-full bg-paper text-night display text-[24px] flex items-center justify-center rotate-12 border-2 border-night">7</span>
      )}
    </div>
  );
}
