"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export type CategoryFormState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string> };

const fields = z.object({
  name: z.string().trim().min(2, "At least 2 characters.").max(40, "40 characters max."),
  description: z.string().trim().max(140, "140 characters max.").default(""),
  kind: z.enum(["trivia", "song_wars", "both"], { message: "Pick where it's used." }),
  image_path: z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z
      .string()
      .regex(/^categories\/[A-Za-z0-9._-]{1,100}$/, "That image upload isn't valid. Pick it again.")
      .nullable(),
  ),
  image_alt: z.string().trim().max(140, "140 characters max.").default(""),
});

/** Remove replaced/removed cover images from Storage (best effort). */
async function removeImage(path: string | null | undefined) {
  if (!path) return;
  const supabase = await createClient();
  await supabase.storage.from("content-images").remove([path]);
}

function errorsOf(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) out[String(i.path[0] ?? "form")] ??= i.message;
  return out;
}

function friendly(code: string | undefined, fallback: string) {
  if (code === "23505") return "A category with that name already exists.";
  if (code === "23503") return "This category is in use. Archive it instead.";
  if (code === "42501") return "Only admins can do that.";
  return fallback;
}

async function log(adminId: string, action: string, entityId: string | null, details: Record<string, unknown> = {}) {
  const supabase = await createClient();
  await supabase.from("admin_actions_log").insert({
    admin_id: adminId,
    action,
    entity_type: "category",
    entity_id: entityId,
    details,
  });
}

export async function createCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  const me = await requireAdmin();
  const parsed = fields.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: errorsOf(parsed.error) };

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("categories")
    .insert({ ...parsed.data, sort_order: (last?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error) return { message: friendly(error.code, "Couldn't create the category.") };

  await log(me.id, "create", data.id, { name: parsed.data.name });
  refresh();
  return { ok: true, message: `Added “${parsed.data.name}”.` };
}

export async function updateCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  const me = await requireAdmin();
  const id = z.uuid().safeParse(formData.get("id"));
  const parsed = fields.safeParse(Object.fromEntries(formData));
  if (!id.success) return { message: "Unknown category." };
  if (!parsed.success) return { fieldErrors: errorsOf(parsed.error) };

  const supabase = await createClient();
  const { data: before } = await supabase.from("categories").select("image_path").eq("id", id.data).maybeSingle();
  const { error } = await supabase.from("categories").update(parsed.data).eq("id", id.data);
  if (error) return { message: friendly(error.code, "Couldn't save changes.") };
  if (before?.image_path && before.image_path !== parsed.data.image_path) await removeImage(before.image_path);

  await log(me.id, "update", id.data, parsed.data);
  refresh();
  return { ok: true, message: "Saved." };
}

export async function moveCategory(id: string, direction: -1 | 1) {
  const me = await requireAdmin();
  const supabase = await createClient();
  const { data: rows } = await supabase.from("categories").select("id, sort_order").order("sort_order").order("name");
  if (!rows) return;
  const i = rows.findIndex((r) => r.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= rows.length) return;
  [rows[i], rows[j]] = [rows[j], rows[i]];
  // Renumber so orders stay unique and gap-free.
  await Promise.all(
    rows.map((r, k) => (r.sort_order === k + 1 ? null : supabase.from("categories").update({ sort_order: k + 1 }).eq("id", r.id))),
  );
  await log(me.id, "reorder", id, { direction });
  refresh();
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<CategoryFormState> {
  const me = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("categories").update({ is_archived: archived }).eq("id", id);
  if (error) return { message: friendly(error.code, "Couldn't update the category.") };
  await log(me.id, archived ? "archive" : "restore", id);
  refresh();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<CategoryFormState> {
  const me = await requireAdmin();
  const supabase = await createClient();
  const { data: before } = await supabase.from("categories").select("image_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return { message: friendly(error.code, "Couldn't delete the category.") };
  await removeImage(before?.image_path);
  await log(me.id, "delete", id);
  refresh();
  return { ok: true };
}
