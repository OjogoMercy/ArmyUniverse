"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export type Result = { ok: boolean; message?: string; count?: number };

const questionSchema = z
  .object({
    id: z.uuid().optional(),
    difficulty: z.number().int().min(1).max(3),
    category_id: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable()),
    text: z.string().trim().min(5, "The question needs at least 5 characters.").max(160, "160 characters max."),
    options: z.array(z.string().trim().min(1, "Fill in all 4 answers.").max(80, "Answers are 80 characters max.")).length(4),
    answer_index: z.number().int().min(0).max(3),
    explanation: z.string().trim().max(240, "240 characters max.").default(""),
    image_path: z.preprocess(
      (v) => (v === "" || v == null ? null : v),
      z.string().regex(/^questions\/[A-Za-z0-9._-]{1,100}$/).nullable(),
    ),
    image_alt: z.string().trim().max(140).default(""),
    status: z.enum(["draft", "published", "archived"]),
  })
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase())).size === 4, { message: "The 4 answers must all be different." });
export type QuestionInput = z.input<typeof questionSchema>;

async function log(adminId: string, action: string, entityId: string | null, details: Record<string, unknown> = {}) {
  const supabase = await createClient();
  await supabase.from("admin_actions_log").insert({ admin_id: adminId, action, entity_type: "trivia_question", entity_id: entityId, details });
}

export async function saveQuestion(input: QuestionInput): Promise<Result> {
  const me = await requireAdmin();
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { id, ...fields } = parsed.data;
  const supabase = await createClient();

  if (id) {
    const { data: before } = await supabase.from("trivia_questions").select("image_path").eq("id", id).maybeSingle();
    const { error } = await supabase.from("trivia_questions").update(fields).eq("id", id);
    if (error) return { ok: false, message: "Couldn't save the question." };
    if (before?.image_path && before.image_path !== fields.image_path) {
      await supabase.storage.from("content-images").remove([before.image_path]);
    }
    await log(me.id, "update", id, { status: fields.status });
  } else {
    const { data, error } = await supabase
      .from("trivia_questions")
      .insert({ ...fields, created_by: me.id })
      .select("id")
      .single();
    if (error) return { ok: false, message: "Couldn't add the question." };
    await log(me.id, "create", data.id, { status: fields.status });
  }
  refresh();
  return { ok: true, message: id ? "Saved." : "Question added." };
}

export async function setQuestionStatus(id: string, status: "draft" | "published" | "archived"): Promise<Result> {
  const me = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Unknown question." };
  const supabase = await createClient();
  const { error } = await supabase.from("trivia_questions").update({ status }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't update the question." };
  await log(me.id, status, id);
  refresh();
  return { ok: true };
}

/** Delete only questions that were never used; used ones must be archived. */
export async function deleteQuestion(id: string): Promise<Result> {
  const me = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Unknown question." };
  const supabase = await createClient();
  const { data: stats } = await supabase.rpc("trivia_question_stats");
  const s = (stats as { question_id: string; times_used: number; answers: number }[] | null)?.find((x) => x.question_id === id);
  if (s && (s.times_used > 0 || s.answers > 0)) return { ok: false, message: "This question has been used. Archive it instead." };
  const { data: before } = await supabase.from("trivia_questions").select("image_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("trivia_questions").delete().eq("id", id);
  if (error) return { ok: false, message: "This question has been used. Archive it instead." };
  if (before?.image_path) await supabase.storage.from("content-images").remove([before.image_path]);
  await log(me.id, "delete", id);
  refresh();
  return { ok: true };
}

const importRow = z.object({
  text: z.string().trim().min(5).max(160),
  options: z.array(z.string().trim().min(1).max(80)).length(4),
  answer_index: z.number().int().min(0).max(3),
  explanation: z.string().trim().max(240).default(""),
  difficulty: z.number().int().min(1).max(3),
  category_id: z.uuid().nullable(),
});

export async function importQuestions(rows: z.input<typeof importRow>[], publish: boolean): Promise<Result> {
  const me = await requireAdmin();
  if (!Array.isArray(rows) || rows.length === 0) return { ok: false, message: "Nothing to import." };
  if (rows.length > 500) return { ok: false, message: "Import up to 500 questions at a time." };
  const clean = [];
  for (const [i, r] of rows.entries()) {
    const p = importRow.safeParse(r);
    if (!p.success) return { ok: false, message: `Row ${i + 1}: ${p.error.issues[0]?.message ?? "invalid"}` };
    clean.push({ ...p.data, status: publish ? "published" : "draft", created_by: me.id });
  }
  const supabase = await createClient();
  const { error } = await supabase.from("trivia_questions").insert(clean);
  if (error) return { ok: false, message: "Import failed. Nothing was added." };
  await log(me.id, "import", null, { count: clean.length, publish });
  refresh();
  return { ok: true, count: clean.length, message: `Imported ${clean.length} questions.` };
}

export async function scheduleDay(day: string, difficulty: number, ids: string[] | null): Promise<Result> {
  await requireAdmin();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || ![1, 2, 3].includes(difficulty)) return { ok: false, message: "Unknown day." };
  if (ids && (ids.length !== 5 || !ids.every((x) => z.uuid().safeParse(x).success))) return { ok: false, message: "Pick exactly 5 questions." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("trivia_schedule_set", { p_day: day, p_difficulty: difficulty, p_ids: ids });
  if (error) return { ok: false, message: error.message.length < 120 ? error.message : "Couldn't save the schedule." };
  refresh();
  return { ok: true };
}

export async function setTodayPaused(paused: boolean): Promise<Result> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("trivia_set_paused", { p_paused: paused });
  if (error) return { ok: false, message: "Couldn't update today's quiz." };
  refresh();
  return { ok: true };
}
