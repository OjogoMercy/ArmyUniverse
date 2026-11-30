"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export type Result = { ok: boolean; message?: string; id?: string };

const image = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^polls\/[A-Za-z0-9._-]{1,100}$/).nullable());

const pollSchema = z
  .object({
    id: z.uuid().optional(),
    title: z.string().trim().min(5, "The question needs at least 5 characters.").max(120, "120 characters max."),
    description: z.string().trim().max(240, "240 characters max.").default(""),
    category_id: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable()),
    cover_image_path: image,
    cover_image_alt: z.string().trim().max(140).default(""),
    opens_at: z.iso.datetime({ offset: true }).nullable(),
    closes_at: z.iso.datetime({ offset: true, message: "Pick when voting closes." }),
    options: z
      .array(z.object({ label: z.string().trim().min(1).max(60), sub: z.string().trim().max(80).default(""), image_path: image }))
      .min(2, "Add at least two options.")
      .max(6, "Up to 6 options."),
  })
  .refine((p) => !p.opens_at || new Date(p.opens_at) < new Date(p.closes_at), { message: "Voting must open before it closes." })
  .refine((p) => new Set(p.options.map((o) => o.label.toLowerCase())).size === p.options.length, { message: "Options must all be different." });
export type PollInput = z.input<typeof pollSchema>;

export async function savePoll(input: PollInput, publish: boolean): Promise<Result> {
  await requireAdmin();
  const parsed = pollSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  if (new Date(parsed.data.closes_at).getTime() <= Date.now()) return { ok: false, message: "Pick a closing time in the future." };
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_poll", { p: parsed.data });
  if (error) return { ok: false, message: error.message.length < 120 ? error.message : "Couldn't save the poll." };
  if (publish) {
    const { error: pubErr } = await supabase.rpc("admin_poll_action", { p_id: id, p_action: "publish" });
    if (pubErr) return { ok: false, message: pubErr.message, id: id as string };
  }
  refresh();
  return { ok: true, id: id as string, message: publish ? "Published! Members can vote now." : "Saved as draft." };
}

const ACTIONS = ["publish", "unpublish", "pause", "resume", "close", "reopen", "announce", "archive", "restore", "delete"] as const;
export type PollAction = (typeof ACTIONS)[number];

export async function pollAction(id: string, action: PollAction, optionId?: string): Promise<Result> {
  await requireAdmin();
  if (!ACTIONS.includes(action) || !z.uuid().safeParse(id).success) return { ok: false, message: "Unknown action." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_poll_action", { p_id: id, p_action: action, p_option: optionId ?? null });
  if (error) return { ok: false, message: error.message.length < 120 ? error.message : "That didn't work." };
  const files = (data as { removed_files: string[] }).removed_files;
  if (files?.length) await supabase.storage.from("content-images").remove(files);
  refresh();
  return { ok: true };
}
