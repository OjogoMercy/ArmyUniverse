// Shared helpers for Home/Profile: universe colours, feed + history text.
import { levelInfo } from "./constants";
import { fieldSize, roundName } from "./song-wars";
import { levelName } from "./trivia";

export const UNIVERSE_COLOURS = [
  { slug: "lavender", name: "Lavender", short: "LAV", hex: "#B69AFF" },
  { slug: "blue", name: "Electric blue", short: "BLUE", hex: "#72B8FF" },
  { slug: "rose", name: "Soft rose", short: "ROSE", hex: "#F28BC5" },
  { slug: "ivory", name: "Warm ivory", short: "IVORY", hex: "#F5F0FF" },
  { slug: "silver", name: "Moon silver", short: "SILVER", hex: "#AAA1C4" },
] as const;

export function universeColour(slug: string | null | undefined) {
  return UNIVERSE_COLOURS.find((c) => c.slug === slug) ?? UNIVERSE_COLOURS[0];
}

export type FeedEvent = { type: string; payload: Record<string, unknown>; at: string; nickname?: string | null };

const roundLabel = (p: Record<string, unknown>) => {
  const rounds = Number(p.rounds ?? 0);
  const round = Number(p.round ?? 0);
  return rounds && round ? roundName(fieldSize(2 ** rounds, round)) : "a round";
};

/** Public community feed line: [who, what]. */
export function feedLine(e: FeedEvent): [string, string] | null {
  const p = e.payload ?? {};
  switch (e.type) {
    case "joined":
      return [e.nickname ?? "A new ARMY", "joined the Universe."];
    case "level_up": {
      const l = levelInfo(Number(p.to ?? 1));
      return [e.nickname ?? "An ARMY", `reached ${l.emoji} ${l.name}.`];
    }
    case "song_wars_round_closed":
      return [String(p.tournament ?? "Song Wars"), `${roundLabel(p)} closed. Winners revealed.`];
    case "song_wars_champion":
      return [String(p.song ?? "A song"), `won ${String(p.tournament ?? "Song Wars")}.`];
    case "poll_announced":
      return ["Admins", `announced “${String(p.winner)}” for “${String(p.title)}”.`];
    case "borahae_milestone":
      return [e.nickname ?? "An ARMY", `sent their ${Number(p.count).toLocaleString("en-US")}th Borahae.`];
    default:
      return null;
  }
}

/** Private ticket-stub line: [kind, what]. */
export function historyLine(e: FeedEvent): [string, string] | null {
  const p = e.payload ?? {};
  switch (e.type) {
    case "joined":
      return ["DAY ONE", "Made your ARMY ID"];
    case "level_up": {
      const l = levelInfo(Number(p.to ?? 1));
      return ["LEVEL UP", `Reached ${l.emoji} ${l.name}`];
    }
    case "song_wars_vote":
      return [`SONG WARS · ${roundLabel(p).toUpperCase()}`, `Lit up a song in ${String(p.tournament ?? "Song Wars")}`];
    case "trivia_set":
      return ["DAILY TRIVIA", `${Number(p.correct)} / 5 on ${levelName(Number(p.difficulty))}`];
    case "poll_vote":
      return ["POLL BALLOT", `Sealed “${String(p.title)}”`];
    case "ot7_complete":
      return ["FAN ZONE", "Completed the OT7 constellation"];
    case "avatar_added":
      return ["ARMY ID", "Added a profile picture"];
    case "borahae_milestone":
      return ["FAN ZONE", `Sent your ${Number(p.count).toLocaleString("en-US")}th Borahae`];
    default:
      return null;
  }
}

export function timeAgo(iso: string, now: number) {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}M`;
  if (s < 86400) return `${Math.floor(s / 3600)}H`;
  return `${Math.floor(s / 86400)}D`;
}

export function stubDate(iso: string, today: string) {
  const d = new Date(iso);
  const day = new Date(d.getTime() + 3600_000).toISOString().slice(0, 10);
  if (day === today) return "TODAY";
  const y = new Date(new Date(today + "T00:00:00Z").getTime() - 86_400_000).toISOString().slice(0, 10);
  if (day === y) return "YDAY";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "Africa/Lagos" }).toUpperCase();
}
