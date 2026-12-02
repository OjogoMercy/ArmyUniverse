import "server-only";
import { headers } from "next/headers";

/** Where email links should send people back to: the site the form was
 *  submitted from, else the configured site URL. Always a bare origin (no
 *  trailing slash), so links match Supabase's Redirect URLs allow-list. */
export async function siteOrigin() {
  const h = await headers();
  for (const raw of [h.get("origin"), process.env.NEXT_PUBLIC_SITE_URL]) {
    try {
      if (raw) return new URL(raw).origin;
    } catch {
      // ignore malformed values and try the next one
    }
  }
  return "http://localhost:3000";
}
