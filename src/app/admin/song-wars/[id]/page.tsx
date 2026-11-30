import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { TournamentBuilder } from "../builder";

export const metadata: Metadata = { title: "Edit tournament" };

export default function EditTournamentPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
      <EditBuilder params={params} />
    </Suspense>
  );
}

async function EditBuilder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: t }, { data: songs }, { data: categories }] = await Promise.all([
    supabase.from("tournaments").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("tournament_songs")
      .select("id, title, artist, album, year, artwork_path, artwork_alt")
      .eq("tournament_id", id)
      .order("seed"),
    supabase
      .from("categories")
      .select("id, name, description")
      .in("kind", ["song_wars", "both"])
      .eq("is_archived", false)
      .order("sort_order"),
  ]);
  if (!t) notFound();
  if (t.status !== "draft") redirect(`/admin/song-wars/${id}/live`);
  return (
    <TournamentBuilder
      isNew={false}
      categories={categories ?? []}
      initial={{
        id: t.id,
        title: t.title,
        description: t.description,
        category_id: t.category_id,
        cover_image_path: t.cover_image_path,
        cover_image_alt: t.cover_image_alt,
        show_live_pct: t.show_live_pct,
        rounds: t.rounds,
        round_hours: t.round_hours,
        starts_at: t.starts_at,
        seeding: t.seeding,
        shuffle_seed: t.shuffle_seed,
        songs: songs ?? [],
      }}
    />
  );
}
