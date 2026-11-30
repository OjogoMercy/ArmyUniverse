"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { firstRoundPairs } from "@/lib/song-wars";

const imagePath = (folder: string) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.string().regex(new RegExp(`^${folder}/[A-Za-z0-9._-]{1,100}$`)).nullable(),
  );

const songSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1, "Every song needs a title.").max(80),
  artist: z.string().trim().max(60).default("BTS"),
  album: z.string().trim().max(80).default(""),
  year: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(1990).max(2100).nullable()),
  artwork_path: imagePath("songs"),
  artwork_alt: z.string().trim().max(140).default(""),
});

const draftSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().max(60),
  description: z.string().trim().max(240).default(""),
  category_id: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable()),
  cover_image_path: imagePath("tournaments"),
  cover_image_alt: z.string().trim().max(140).default(""),
  show_live_pct: z.boolean(),
  rounds: z.number().int().min(3).max(6),
  round_hours: z.union([z.literal(12), z.literal(24), z.literal(48), z.literal(72)]),
  starts_at: z.iso.datetime({ offset: true }).nullable(),
  seeding: z.enum(["list", "random"]),
  shuffle_seed: z.number().int().min(1).max(1_000_000),
  songs: z.array(songSchema).max(96),
});
export type TournamentDraft = z.infer<typeof draftSchema>;

export type ActionResult = { ok: boolean; message?: string; id?: string; status?: string };

function friendly(message: string | undefined, fallback: string) {
  if (!message) return fallback;
  if (/duplicate key|unique/i.test(message)) return "Two songs have the same title. Rename one.";
  if (/foreign key/i.test(message)) return "That category no longer exists. Pick another.";
  return message.length < 140 ? message : fallback;
}

async function removeFiles(paths: unknown) {
  const list = Array.isArray(paths) ? paths.filter((p): p is string => typeof p === "string") : [];
  if (!list.length) return;
  const supabase = await createClient();
  await supabase.storage.from("content-images").remove(list);
}

export async function saveTournamentDraft(input: TournamentDraft): Promise<ActionResult> {
  await requireAdmin();
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  }
  const titles = parsed.data.songs.map((s) => s.title.toLowerCase());
  if (new Set(titles).size !== titles.length) return { ok: false, message: "Two songs have the same title. Rename one." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_tournament_draft", { p: parsed.data });
  if (error) return { ok: false, message: friendly(error.message, "Couldn't save the draft.") };
  await removeFiles((data as { removed_artwork: unknown }).removed_artwork);
  return { ok: true, id: (data as { id: string }).id };
}

/** Publish using matchups computed on the server from the saved draft. */
export async function publishTournament(id: string, startNow: boolean): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { data: t } = await supabase.from("tournaments").select("rounds, seeding, shuffle_seed").eq("id", id).single();
  if (!t) return { ok: false, message: "Tournament not found." };
  const { data: songs } = await supabase
    .from("tournament_songs")
    .select("id, seed")
    .eq("tournament_id", id)
    .order("seed");
  const size = 2 ** t.rounds;
  const pairs = firstRoundPairs(songs ?? [], size, t.seeding, t.shuffle_seed);
  if (pairs.some(([a, b]) => !a || !b)) return { ok: false, message: `The bracket needs ${size} songs.` };

  const { data, error } = await supabase.rpc("publish_tournament", {
    p_id: id,
    p_pairs: pairs.map(([a, b]) => [a!.id, b!.id]),
    p_start_now: startNow,
  });
  if (error) return { ok: false, message: friendly(error.message, "Couldn't publish.") };
  refresh();
  return { ok: true, id, status: (data as { status: string }).status };
}

const ACTIONS = [
  "pause",
  "resume",
  "end_round",
  "start_next",
  "show_live_pct",
  "hide_live_pct",
  "unpublish",
  "archive",
  "restore",
  "delete",
] as const;
export type TournamentAction = (typeof ACTIONS)[number];

export async function tournamentAction(id: string, action: TournamentAction): Promise<ActionResult> {
  await requireAdmin();
  if (!ACTIONS.includes(action) || !z.uuid().safeParse(id).success) return { ok: false, message: "Unknown action." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_tournament_action", { p_id: id, p_action: action });
  if (error) return { ok: false, message: friendly(error.message, "That didn't work. Try again.") };
  await removeFiles((data as { removed_files: unknown }).removed_files);
  refresh();
  return { ok: true };
}
