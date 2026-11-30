import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Delete uploaded images that nothing points to any more (abandoned forms,
 * replaced pictures). Only files older than 24 hours are considered, so
 * forms being filled in right now are never affected. Uses the Storage API
 * (Supabase doesn't allow deleting storage rows with SQL).
 */
export async function cleanupOrphanedImages(): Promise<{ removed: number }> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("orphaned_images");
  if (error) throw new Error("Couldn't list unused images");
  const rows = (data ?? []) as { bucket: string; name: string }[];
  let removed = 0;
  for (const bucket of ["avatars", "content-images"] as const) {
    const names = rows.filter((r) => r.bucket === bucket).map((r) => r.name);
    for (let i = 0; i < names.length; i += 100) {
      const batch = names.slice(i, i + 100);
      const { data: gone } = await admin.storage.from(bucket).remove(batch);
      removed += gone?.length ?? 0;
    }
  }
  return { removed };
}
