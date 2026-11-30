export type PollOption = { id: string; label: string; sub: string; image_path: string | null };

/** What members get: never counts, never which option they picked. */
export type MemberPoll = {
  id: string;
  kind: "standard" | "colour_of_week";
  title: string;
  description: string;
  category: string | null;
  cover_image_path: string | null;
  cover_image_alt: string;
  status: "live" | "paused" | "closed";
  closes_at: string;
  raised_by: string | null;
  voted: boolean;
  announced: string | null;
  options: PollOption[];
};

export type AdminPoll = {
  id: string;
  kind: string;
  title: string;
  description: string;
  category_id: string | null;
  cover_image_path: string | null;
  cover_image_alt: string;
  status: "draft" | "scheduled" | "live" | "paused" | "closed" | "archived";
  opens_at: string | null;
  closes_at: string;
  announced_option: string | null;
  created_at: string;
  total: number;
  options: (PollOption & { votes: number })[];
  voters: { nickname: string; planet: string; at: string }[];
};

export function closesIn(iso: string, nowIso: string) {
  const ms = new Date(iso).getTime() - new Date(nowIso).getTime();
  if (ms <= 0) return "CLOSED";
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  if (d >= 1) return `${d} ${d === 1 ? "DAY" : "DAYS"}`;
  if (h >= 1) return `${h} ${h === 1 ? "HOUR" : "HOURS"}`;
  return "UNDER AN HOUR";
}
