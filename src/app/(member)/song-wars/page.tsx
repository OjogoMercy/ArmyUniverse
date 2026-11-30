import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Song Wars" };

export default function Page() {
  return <ComingSoon title="SONG WARS" accent="two songs, one ARMY favourite" body="The bracket is being built. Every round is a face-off, and your light decides who goes through. Scores stay sealed until each round closes." scope="SCOPE 2" bg="bg-paper" />;
}
