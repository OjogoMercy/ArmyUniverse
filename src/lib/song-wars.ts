// Song Wars: shared types + bracket maths (used by the admin preview, the
// publish action and the member bracket so they always agree).

export type SwStatus = "draft" | "scheduled" | "live" | "paused" | "closed" | "archived";

export type SwSong = {
  id: string;
  seed: number;
  title: string;
  artist: string;
  album: string;
  year: number | null;
  artwork_path: string | null;
  artwork_alt: string;
};

export type SwRound = {
  round_no: number;
  opens_at: string;
  closes_at: string;
  status: "upcoming" | "live" | "closed";
  /** Waiting for an admin to start it (after a round was ended early). */
  held: boolean;
};

/** Decided by the database (sw_phase); the UI never re-derives it. */
export type SwPhase = "draft" | "scheduled" | "voting" | "paused" | "between_rounds" | "awaiting_admin" | "complete" | "archived";

export type SwMatch = {
  id: string;
  round_no: number;
  slot: number;
  song_a: string;
  song_b: string;
  winner: string | null;
  votes_a: number | null;
  votes_b: number | null;
  my_pick: string | null;
};

export type SwBoard = {
  server_now: string;
  tournament: {
    id: string;
    title: string;
    description: string;
    category: string | null;
    cover_image_path: string | null;
    cover_image_alt: string;
    status: SwStatus;
    phase: SwPhase;
    rounds: number;
    round_hours: number;
    size: number;
    show_live_pct: boolean;
    current_round: number;
    starts_at: string | null;
    paused_at: string | null;
  };
  rounds: SwRound[];
  songs: SwSong[];
  matches: SwMatch[];
};

export type SwStats = {
  votes_round: number;
  voters_round: number;
  members: number;
  last_hour: number;
  prev_hour: number;
  hourly: { hour: string; votes: number }[];
  log: { action: string; at: string; by: string | null }[];
};

export const ROUND_OPTIONS = [3, 4, 5, 6] as const;
export const DURATIONS = [
  { hours: 12, label: "12 hours" },
  { hours: 24, label: "24 hours" },
  { hours: 48, label: "48 hours" },
  { hours: 72, label: "72 hours" },
] as const;

/** Songs left in a round, e.g. round 1 of a 32-song bracket → 32. */
export function fieldSize(bracketSize: number, roundNo: number) {
  return bracketSize / 2 ** (roundNo - 1);
}

export function roundName(field: number) {
  if (field === 2) return "Final";
  if (field === 4) return "Semifinals";
  if (field === 8) return "Quarterfinals";
  return `Round of ${field}`;
}

export function roundShort(field: number) {
  if (field === 2) return "FINAL";
  if (field === 4) return "SF";
  if (field === 8) return "QF";
  if (field === 16) return "SWEET 16";
  return `R${field}`;
}

/** Standard bracket seed order, so seeds 1 and 2 can only meet in the final.
 *  8 → [1, 8, 4, 5, 2, 7, 3, 6] */
export function seedOrder(size: number) {
  let order = [1];
  while (order.length < size) {
    const sum = order.length * 2 + 1;
    order = order.flatMap((s) => [s, sum - s]);
  }
  return order;
}

function shuffled<T>(items: T[], shuffleSeed: number) {
  let seed = (shuffleSeed * 9301 + 49297) % 2147483647 || 1;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** First-round pairs. `songs` must be in seed order; missing slots are null. */
export function firstRoundPairs<T extends { seed: number }>(
  songs: T[],
  size: number,
  seeding: "list" | "random",
  shuffleSeed: number,
): [T | null, T | null][] {
  const inBracket = songs.filter((s) => s.seed <= size);
  if (seeding === "random") {
    const order = shuffled(inBracket, shuffleSeed);
    return Array.from({ length: size / 2 }, (_, k) => [order[2 * k] ?? null, order[2 * k + 1] ?? null]);
  }
  const bySeed = new Map(inBracket.map((s) => [s.seed, s]));
  const order = seedOrder(size);
  return Array.from({ length: size / 2 }, (_, k) => [bySeed.get(order[2 * k]) ?? null, bySeed.get(order[2 * k + 1]) ?? null]);
}

export function initials(title: string) {
  return (
    title
      .replace(/[^A-Za-z0-9 ]/g, "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "♪"
  );
}

const TILES = ["#2A2440", "#33242F", "#1E2A4A", "#262A3D", "#2F2638", "#232B48", "#36262F", "#28233F"];
export function tileColour(index: number) {
  return TILES[index % TILES.length];
}

/** Lagos time (WAT, UTC+1, no daylight saving) helpers for admin inputs. */
export function watToIso(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00+01:00`);
  return isNaN(d.getTime()) ? null : d.toISOString();
}
export function isoToWat(iso: string | null) {
  if (!iso) return { date: "", time: "18:00" };
  const d = new Date(new Date(iso).getTime() + 3600_000);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
}
export function formatWat(iso: string | number | Date) {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Africa/Lagos",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
