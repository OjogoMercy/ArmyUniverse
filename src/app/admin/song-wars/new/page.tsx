import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { TournamentBuilder } from "../builder";

export const metadata: Metadata = { title: "New tournament" };

export default function NewTournamentPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
      <NewBuilder />
    </Suspense>
  );
}

async function NewBuilder() {
  // createClient() marks this as request-time, so a fresh id per visit is fine.
  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("id, name, description")
    .in("kind", ["song_wars", "both"])
    .eq("is_archived", false)
    .order("sort_order");
  return (
    <TournamentBuilder
      isNew
      categories={categories ?? []}
      initial={{
        id: crypto.randomUUID(),
        title: "",
        description: "",
        category_id: null,
        cover_image_path: null,
        cover_image_alt: "",
        show_live_pct: false,
        rounds: 4,
        round_hours: 24,
        starts_at: null,
        seeding: "list",
        shuffle_seed: 1,
        songs: [],
      }}
    />
  );
}
