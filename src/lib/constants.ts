// Static reference data shared by server and client. Database values
// (slugs) must match the checks in supabase/migrations.

export const COLORS = {
  night: "#17152E",
  surface: "#211B3D",
  raised: "#2B2350",
  line: "#393160",
  line2: "#4A4072",
  line3: "#5D5288",
  ink: "#F5F0FF",
  muted: "#AAA1C4",
  faint: "#8E86AD",
  lavender: "#B69AFF",
  blue: "#72B8FF",
  rose: "#F28BC5",
  white: "#FFFFFF",
} as const;

export const PLANETS = [
  { slug: "lilac-moon", name: "Lilac Moon", c1: "#B69AFF", c2: "#F28BC5" },
  { slug: "stardust", name: "Stardust", c1: "#F28BC5", c2: "#B69AFF" },
  { slug: "nebula", name: "Nebula", c1: "#72B8FF", c2: "#F28BC5" },
  { slug: "comet", name: "Comet", c1: "#AAA1C4", c2: "#72B8FF" },
  { slug: "moonbeam", name: "Moonbeam", c1: "#FFFFFF", c2: "#B69AFF" },
  { slug: "galaxy", name: "Galaxy", c1: "#4A4072", c2: "#F28BC5" },
] as const;
export type PlanetSlug = (typeof PLANETS)[number]["slug"];

// Photos live in /public. File names are case-sensitive once deployed.
export const MEMBERS = [
  { slug: "rm", name: "RM", photo: "/RM.jpg" },
  { slug: "jin", name: "Jin", photo: "/jin.jpg" },
  { slug: "suga", name: "SUGA", photo: "/suga.jpg" },
  { slug: "j-hope", name: "j-hope", photo: "/jhope.jpg" },
  { slug: "jimin", name: "Jimin", photo: "/jimin.jpg" },
  { slug: "v", name: "V", photo: "/v.jpg" },
  { slug: "jung-kook", name: "Jung Kook", photo: "/jungkook.jpg" },
] as const;
export type MemberSlug = (typeof MEMBERS)[number]["slug"];

export const LIGHTSTICK_COLOURS = [
  { key: "lavender", label: "Lavender", hex: COLORS.lavender },
  { key: "rose", label: "Rose", hex: COLORS.rose },
  { key: "blue", label: "Blue", hex: COLORS.blue },
  { key: "ivory", label: "Ivory", hex: COLORS.ink },
] as const;

export const LEVELS = [
  { level: 1, name: "New ARMY", emoji: "🌱", min: 0, unlock: "Default profile" },
  { level: 2, name: "Rising ARMY", emoji: "⭐", min: 50, unlock: "Profile badge" },
  { level: 3, name: "Purple Heart", emoji: "💜", min: 150, unlock: "Exclusive lightstick colour" },
  { level: 4, name: "ARMY Star", emoji: "🌟", min: 300, unlock: "Special profile frame" },
  { level: 5, name: "Cosmic ARMY", emoji: "🪐", min: 500, unlock: "Exclusive lightstick effect" },
  { level: 6, name: "Universe Legend", emoji: "✨", min: 800, unlock: "Legendary profile badge and animation" },
] as const;

export const REWARDS = {
  checkin: 5,
  vote: 2,
  triviaComplete: 3,
  triviaCorrect: 2,
  profileComplete: 15,
  streak3: 3,
  streak7: 5,
} as const;

export const CATEGORY_KINDS = [
  { key: "trivia", label: "Trivia" },
  { key: "song_wars", label: "Song Wars" },
  { key: "both", label: "Both" },
] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number]["key"];

export const COMMUNITY_TIMEZONE = "Africa/Lagos";

export function planetBySlug(slug: string | null | undefined) {
  return PLANETS.find((p) => p.slug === slug) ?? PLANETS[0];
}
export function memberName(slug: string | null | undefined) {
  return MEMBERS.find((m) => m.slug === slug)?.name ?? null;
}
export function levelInfo(level: number) {
  return LEVELS.find((l) => l.level === level) ?? LEVELS[0];
}
export function nextLevel(level: number) {
  return LEVELS.find((l) => l.level === level + 1) ?? null;
}
export function formatArmyNo(n: number) {
  return String(n).padStart(4, "0");
}
