import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/dal";
import { Lightstick } from "@/components/art";
import { AdminMenuButton, AdminSidebar } from "@/components/admin/admin-nav";

export const metadata: Metadata = { title: { default: "Control Centre", template: "%s · Control Centre" } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-admin min-h-dvh flex flex-col">
      {/* No backdrop-blur here: it would trap the phone menu drawer (position: fixed) inside the bar. */}
      <header className="sticky top-0 z-30 h-16 bg-night border-b border-line">
        <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AdminMenuButton />
            <Lightstick color="#B69AFF" width={14} />
            <span className="display text-[17px] tracking-[-0.02em] truncate">Army Universe</span>
            <span className="hidden sm:inline font-mono text-[11px] font-semibold tracking-[0.12em] text-muted">CONTROL CENTRE</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/home" className="hidden sm:inline text-[14px] text-muted no-underline hover:text-ink">
              View member site
            </Link>
            <Suspense fallback={<span className="w-32 h-9 rounded-full bg-surface animate-pulse" aria-hidden />}>
              <AdminChip />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="flex-1 flex">
        <AdminSidebar />
        <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 sm:py-8">
          <Suspense fallback={<div className="h-64 rounded-2xl bg-surface animate-pulse" aria-busy="true" />}>
            <AdminGate>{children}</AdminGate>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/** Only admins get past this point; others are redirected. */
async function AdminGate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}

async function AdminChip() {
  const me = await requireAdmin();
  const initials = me.nickname.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "AU";
  return (
    <span className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-surface border border-line text-[14px] font-semibold">
      <span className="w-7 h-7 rounded-full bg-lavender text-night flex items-center justify-center font-mono text-[11px]">{initials}</span>
      <span className="max-w-[12ch] truncate">{me.nickname}</span>
    </span>
  );
}
