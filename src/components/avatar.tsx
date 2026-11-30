import Image from "next/image";
import { Planet } from "./art";
import { planetBySlug } from "@/lib/constants";
import { publicImageUrl } from "@/lib/images";

/** A member's profile picture, falling back to their planet. */
export function Avatar({
  avatarPath,
  planet,
  nickname,
  size = 40,
  className = "",
}: {
  avatarPath: string | null | undefined;
  planet: string;
  nickname: string;
  size?: number;
  className?: string;
}) {
  const url = publicImageUrl("avatars", avatarPath);
  if (url) {
    return (
      <Image
        src={url}
        alt={`${nickname}’s profile picture`}
        width={size}
        height={size}
        className={`rounded-full object-cover shrink-0 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  const p = planetBySlug(planet);
  return (
    <span
      className={`rounded-full bg-surface border border-line flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${nickname}, planet ${p.name}`}
    >
      <Planet c1={p.c1} c2={p.c2} size={Math.round(size * 0.85)} outline={false} />
    </span>
  );
}
