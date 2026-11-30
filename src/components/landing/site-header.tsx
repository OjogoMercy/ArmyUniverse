import Link from "next/link";
import { Suspense } from "react";
import { getMemberStatus } from "@/lib/dal";
import { StickIcon } from "./stick-colour";

const LINKS = [
  { href: "/song-wars", label: "SONG WARS" },
  { href: "/trivia", label: "TRIVIA" },
  { href: "/polls", label: "POLLS" },
  { href: "#fanzone", label: "FAN ZONE" },
];

async function AuthLinks() {
  const me = await getMemberStatus();
  if (me) {
    return (
      <>
        {me.role === "admin" && (
          <Link href="/admin" className="inline-flex items-center min-h-11 px-3 sm:px-4 rounded-full border border-lavender/40 text-lavender no-underline">
            ADMIN
          </Link>
        )}
        <Link href="/home" className="inline-flex items-center min-h-11 px-4 rounded-full bg-ink text-night no-underline whitespace-nowrap">
          <span className="sm:hidden">ENTER →</span>
          <span className="hidden sm:inline">MY UNIVERSE →</span>
        </Link>
      </>
    );
  }
  return (
    <>
      <Link href="/login" className="hidden sm:inline-flex items-center min-h-11 px-3 no-underline text-muted">
        LOG IN
      </Link>
      <Link href="#join" className="inline-flex items-center min-h-11 px-4 rounded-full bg-ink text-night no-underline">
        <span className="sm:hidden">GET ID</span>
        <span className="hidden sm:inline">GET YOUR ARMY ID</span>
      </Link>
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="mx-auto max-w-[1280px] px-4 sm:px-8 py-4 sm:py-5 flex items-center justify-between gap-3">
      <Link href="/" className="flex items-center gap-2.5 no-underline" aria-label="Army Universe home">
        <StickIcon width={16} />
        <span className="display text-[18px] sm:text-[20px] tracking-[-0.02em]">ARMY UNIVERSE</span>
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1 font-mono text-[12px] sm:text-[13px] font-semibold tracking-[0.06em]">
        <div className="hidden lg:flex items-center gap-1">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="px-3 py-2 no-underline hover:text-lavender">
              {l.label}
            </Link>
          ))}
        </div>
        <Suspense fallback={<span className="w-24 h-11" aria-hidden />}>
          <AuthLinks />
        </Suspense>
        {/* Phone/tablet menu */}
        <details className="lg:hidden relative">
          <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-center w-11 h-11 rounded-full border border-line cursor-pointer" aria-label="Menu">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="#F5F0FF" strokeWidth="2" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </summary>
          <div className="absolute right-0 top-14 z-40 w-56 rounded-2xl border border-line bg-cosmic p-2 flex flex-col shadow-[0_20px_40px_rgba(0,0,0,.4)]">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="px-4 py-3 rounded-xl no-underline hover:bg-raised">
                {l.label}
              </Link>
            ))}
            <Link href="/login" className="px-4 py-3 rounded-xl no-underline text-muted hover:bg-raised">
              LOG IN
            </Link>
          </div>
        </details>
      </nav>
    </header>
  );
}
