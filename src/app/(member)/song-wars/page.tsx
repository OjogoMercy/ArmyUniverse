import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getMemberStatus } from "@/lib/dal";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { SwBoard } from "@/lib/song-wars";
import { SongWarsView } from "./song-wars-view";

export const metadata: Metadata = { title: "Song Wars" };

export default function SongWarsPage() {
  return (
    <Suspense fallback={<SongWarsSkeleton />}>
      <Board />
    </Suspense>
  );
}

async function Board() {
  if (!isSupabaseConfigured()) return <SongWarsView board={null} signedIn={false} />;
  const supabase = await createClient();
  const [{ data }, me] = await Promise.all([supabase.rpc("song_wars_board"), getMemberStatus()]);
  return <SongWarsView board={(data as SwBoard | null) ?? null} signedIn={Boolean(me)} />;
}

function SongWarsSkeleton() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-10 flex flex-col gap-6" aria-busy="true" aria-label="Loading Song Wars">
      <div className="h-24 w-full max-w-[560px] rounded-2xl bg-surface animate-pulse" />
      <div className="h-[420px] w-full rounded-[28px] bg-surface animate-pulse" />
    </div>
  );
}
