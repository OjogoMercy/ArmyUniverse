"use server";

import { requireAdmin } from "@/lib/dal";
import { cleanupOrphanedImages } from "@/lib/storage-cleanup";

export async function cleanupImages(): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  try {
    const { removed } = await cleanupOrphanedImages();
    return { ok: true, message: removed ? `Removed ${removed} unused ${removed === 1 ? "image" : "images"}.` : "Nothing to clean up." };
  } catch {
    return { ok: false, message: "Cleanup isn't available: SUPABASE_SECRET_KEY is missing on the server." };
  }
}
