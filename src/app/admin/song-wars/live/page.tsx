import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Sidebar shortcut: jump to whichever tournament is running.
export default function CurrentLivePage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
      <Jump />
    </Suspense>
  );
}

async function Jump(): Promise<React.ReactNode> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tournaments")
    .select("id")
    .in("status", ["live", "paused", "scheduled"])
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  redirect(data ? `/admin/song-wars/${data.id}/live` : "/admin/song-wars");
  return null;
}
