import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Polls" };

export default function Page() {
  return <ComingSoon title="THE BALLOT" accent="the admins asked. your light decides." body="Sealed ballots are coming. Only admins will ever see the totals; you’ll see that your vote counted, and earn +2 Stardust for each ballot." scope="SCOPE 4" bg="bg-blue" />;
}
