import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

// Data access layer: the only place that turns a session into a member.
// Call these inside a <Suspense> boundary (they read cookies).

export type MemberStatus = {
  id: string;
  army_no: number;
  nickname: string;
  planet: string;
  bias: string | null;
  wrecker: string | null;
  avatar_path: string | null;
  role: "member" | "admin";
  lifetime_stardust: number;
  level: number;
  level_seen: number;
  joined_at: string;
  community_day: string;
  today_stardust: number;
  checked_in_today: boolean;
  checkin_streak: number;
  lights_today: number;
};

/** The signed-in member, or null. Deduplicated per request. */
export const getMemberStatus = cache(async (): Promise<MemberStatus | null> => {
  if (!isSupabaseConfigured()) return null;
  // Session checks compare token expiry to the current time, so they must
  // only run at request time, never in a prerender/prefetch pass.
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;

  const { data, error } = await supabase.rpc("get_my_status");
  if (error || !data) return null;
  return data as MemberStatus;
});

/** Requires a signed-in member; redirects to log in otherwise. */
export async function requireMember(): Promise<MemberStatus> {
  const member = await getMemberStatus();
  if (!member) redirect("/login");
  return member;
}

/** Requires an admin; non-admins are sent to their Home. */
export async function requireAdmin(): Promise<MemberStatus> {
  const member = await requireMember();
  if (member.role !== "admin") redirect("/home");
  return member;
}
