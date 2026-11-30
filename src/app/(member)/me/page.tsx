import { Suspense } from "react";
import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";
import { AvatarEditor } from "@/components/avatar-editor";
import { signOut } from "@/app/actions/auth";
import { requireMember } from "@/lib/dal";

export const metadata: Metadata = { title: "Your ARMY ID" };

export default function Page() {
  return (
    <>
      <section aria-label="Profile picture" className="mx-auto max-w-[1280px] px-4 sm:px-8 pt-8 sm:pt-12">
        <Suspense fallback={<div className="h-44 rounded-[28px] bg-surface animate-pulse" aria-busy="true" />}>
          <ProfilePicture />
        </Suspense>
      </section>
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

async function ProfilePicture() {
  const me = await requireMember();
  return <AvatarEditor memberId={me.id} nickname={me.nickname} planet={me.planet} avatarPath={me.avatar_path} />;
}
