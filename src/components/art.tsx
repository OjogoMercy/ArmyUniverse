// Shared SVG motifs from the design: lightstick, planet, stars, hearts.

type LightstickProps = {
  color: string;
  width?: number;
  glow?: "none" | "soft" | "strong";
  detailed?: boolean;
  className?: string;
  title?: string;
};

const SPARKLE = "M24 16 L26.4 23.6 L34 26 L26.4 28.4 L24 36 L21.6 28.4 L14 26 L21.6 23.6 Z";

export function Lightstick({
  color,
  width = 16,
  glow = "soft",
  detailed = false,
  className,
  title,
}: LightstickProps) {
  const filter =
    glow === "strong"
      ? `drop-shadow(0 0 24px ${color}) drop-shadow(0 0 60px ${color})`
      : glow === "soft"
        ? `drop-shadow(0 0 8px ${color})`
        : undefined;
  return (
    <svg
      viewBox="0 0 48 96"
      width={width}
      height={width * 2}
      className={className}
      style={{ filter }}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {detailed && <circle cx="24" cy="26" r="22" fill={color} opacity="0.25" />}
      <circle
        cx="24"
        cy="26"
        r="18"
        fill={color}
        stroke={detailed ? "#FFFFFF" : undefined}
        strokeOpacity="0.8"
        strokeWidth={detailed ? 1.2 : 0}
      />
      {detailed && (
        <ellipse cx="17" cy="18" rx="5" ry="3" fill="#FFFFFF" opacity="0.55" transform="rotate(-30 17 18)" />
      )}
      <path d={SPARKLE} fill="#FFFFFF" />
      {detailed && <rect x="15" y="44" width="18" height="8" rx="3" fill="#3A3E58" />}
      <rect
        x="18"
        y={detailed ? 51 : 46}
        width="12"
        height={detailed ? 40 : 44}
        rx="5"
        fill={detailed ? "#23263A" : "#2C2F45"}
        stroke={detailed ? "#4A4E6A" : undefined}
      />
      {detailed && <rect x="22" y="60" width="4" height="10" rx="2" fill={color} />}
    </svg>
  );
}

export function MiniStick({ color, className, style }: { color: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 48 96" width="14" height="28" aria-hidden className={className} style={{ filter: `drop-shadow(0 0 6px ${color})`, ...style }}>
      <circle cx="24" cy="26" r="18" fill={color} />
      <rect x="18" y="44" width="12" height="46" rx="5" fill="#2C2F45" />
    </svg>
  );
}

export function Planet({
  c1,
  c2,
  size = 40,
  outline = true,
  shine = false,
}: {
  c1: string;
  c2: string;
  size?: number;
  outline?: boolean;
  shine?: boolean;
}) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
      <circle cx="24" cy="24" r="14" fill={c1} stroke={outline ? "#10111B" : undefined} strokeWidth={outline ? 1.5 : 0} />
      {shine && <circle cx="19" cy="19" r="3" fill="#FFFFFF" opacity="0.35" />}
      <ellipse
        cx="24"
        cy="26"
        rx="22"
        ry="6"
        fill="none"
        stroke={c2}
        strokeWidth={outline ? 3 : 2.5}
        transform="rotate(-18 24 26)"
      />
    </svg>
  );
}

export function Sparkle({ size = 24, fill = "currentColor", className }: { size?: number; fill?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={className}>
      <path d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z" fill={fill} />
    </svg>
  );
}

export const HEART_PATH =
  "M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6C19 16.5 12 21 12 21z";

export function Heart({ size = 24, fill = "currentColor", className }: { size?: number; fill?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={className}>
      <path d={HEART_PATH} fill={fill} />
    </svg>
  );
}
