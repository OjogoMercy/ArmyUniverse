import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Daily Trivia" };

export default function Page() {
  return <ComingSoon title="ARMY TRIVIA" accent="five questions a day. one bead each time you play." body="Daily sets, the BORAHAE streak bracelet and the weekly chart are on their way. Each correct answer will earn +2 Stardust." scope="SCOPE 3" bg="bg-rose" />;
}
