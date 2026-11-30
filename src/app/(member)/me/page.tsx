import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { signOut } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Your ARMY ID" };

export default function Page() {
  return (
    <>
      <ComingSoon
        title="YOUR PHOTOCARD"
        accent="deco, lightstick, charms and your ARMY journey"
        body="The photocard studio, your level journey and the charm bracelet open soon. Completing your profile will earn a one-time +15 Stardust."
        scope="SCOPE 5"
        bg="bg-lavender"
      />
      <section aria-label="Account" className="mx-auto max-w-[1280px] px-4 sm:px-8 pb-16">
        <form action={signOut}>
          <button type="submit" className="min-h-12 px-6 rounded-full border border-line-3 font-semibold cursor-pointer">
            Log out
          </button>
        </form>
      </section>
    </>
  );
}
