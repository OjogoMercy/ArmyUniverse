import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { SwBoard, SwStats } from "@/lib/song-wars";
import { LiveControl } from "./live-control";

export const metadata: Metadata = { title: "Live control" };

export default function LiveControlPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
      <Live params={params} />
    </Suspense>
  );
}

async function Live({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: board }, { data: stats }] = await Promise.all([
    supabase.rpc("song_wars_board", { p_id: id }),
    supabase.rpc("song_wars_stats", { p_id: id }),
  ]);
  if (!board || !stats) notFound();
  return <LiveControl board={board as SwBoard} stats={stats as SwStats} />;
}
