// Static reference data shared by server and client. Database values
// (slugs) must match the checks in supabase/migrations.

export const COLORS = {
  night: "#10111B",
  surface: "#191B2B",
  raised: "#222538",
  line: "#2C2F45",
  line2: "#3A3E58",
  line3: "#4A4E6A",
  ink: "#F2EFEA",
  muted: "#A5A8B8",
  faint: "#8A8D9F",
  lavender: "#B9A0F8",
  blue: "#829BFF",
  rose: "#E9A7C7",
  white: "#FFFFFF",
} as const;

export const PLANETS = [
  { slug: "lilac-moon", name: "Lilac Moon", c1: "#B9A0F8", c2: "#E9A7C7" },
  { slug: "stardust", name: "Stardust", c1: "#E9A7C7", c2: "#B9A0F8" },
  { slug: "nebula", name: "Nebula", c1: "#829BFF", c2: "#E9A7C7" },
  { slug: "comet", name: "Comet", c1: "#A5A8B8", c2: "#829BFF" },
  { slug: "moonbeam", name: "Moonbeam", c1: "#FFFFFF", c2: "#B9A0F8" },
  { slug: "galaxy", name: "Galaxy", c1: "#3A3E58", c2: "#E9A7C7" },
] as const;
export type PlanetSlug = (typeof PLANETS)[number]["slug"];

export const MEMBERS = [
  { slug: "rm", name: "RM" },
  { slug: "jin", name: "Jin" },
  { slug: "suga", name: "SUGA" },
  { slug: "j-hope", name: "j-hope" },
  { slug: "jimin", name: "Jimin" },
  { slug: "v", name: "V" },
  { slug: "jung-kook", name: "Jung Kook" },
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
