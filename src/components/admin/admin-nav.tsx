"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

type Item = { label: string; href?: string; soon?: boolean; match?: (path: string) => boolean };
const SECTIONS: { title: string; items: Item[] }[] = [
  {
    title: "Song Wars",
    items: [
      {
        label: "Tournaments",
        href: "/admin/song-wars",
        match: (p) => p.startsWith("/admin/song-wars") && !p.endsWith("/live"),
      },
      {
        label: "Live control",
        href: "/admin/song-wars/live",
        match: (p) => p.startsWith("/admin/song-wars") && p.endsWith("/live"),
      },
    ],
  },
  {
    title: "Trivia",
    items: [
      { label: "Question bank", href: "/admin/trivia", match: (p) => p === "/admin/trivia" },
      { label: "Daily quizzes", href: "/admin/trivia/schedule" },
    ],
  },
  { title: "Community", items: [{ label: "Polls", href: "/admin/polls" }] },
  {
    title: "Content",
    items: [
      { label: "Categories", href: "/admin/categories" },
      { label: "Schedule", href: "/admin/schedule" },
    ],
  },
  { title: "People", items: [{ label: "Members", soon: true }] },
];

/** Reads the URL for the active highlight. On dynamic routes the URL is
 *  request-time data, so it sits behind Suspense (static links first). */
function Links({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<LinkList path="" onNavigate={onNavigate} />}>
      <ActiveLinks onNavigate={onNavigate} />
    </Suspense>
  );
}

function ActiveLinks({ onNavigate }: { onNavigate?: () => void }) {
  return <LinkList path={usePathname()} onNavigate={onNavigate} />;
}

function LinkList({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <div className="flex flex-col gap-5">
      {SECTIONS.map((s) => (
        <div key={s.title} className="flex flex-col gap-1">
          <span className="px-3 font-mono text-[11px] font-semibold tracking-[0.12em] uppercase text-faint">{s.title}</span>
          {s.items.map((it) => {
            const active = it.href ? (it.match ? it.match(path) : path.startsWith(it.href)) : false;
            return it.href ? (
              <Link
                key={it.label}
                href={it.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`flex items-center min-h-11 px-3 rounded-xl no-underline text-[15px] ${
                  active ? "bg-raised text-ink font-semibold" : "text-muted hover:text-ink"
                }`}
              >
                {it.label}
              </Link>
            ) : (
              <span key={it.label} className="flex items-center justify-between min-h-11 px-3 rounded-xl text-[15px] text-faint" aria-disabled="true">
                {it.label}
                <span className="font-mono text-[10px] tracking-[0.08em] uppercase px-2 py-0.5 rounded-full bg-raised">Soon</span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function AdminSidebar() {
  return (
    <nav aria-label="Admin sections" className="hidden lg:block w-[240px] shrink-0 border-r border-line p-4 sticky top-16 self-start h-[calc(100dvh-64px)] overflow-y-auto">
      <Links />
    </nav>
  );
}

/** Phone/tablet: the sidebar collapses into a drawer from the top bar. */
export function AdminMenuButton() {
  return (
    <details className="lg:hidden group">
      <summary
        className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-center w-11 h-11 rounded-full border border-line cursor-pointer"
        aria-label="Admin menu"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="#F5F0FF" strokeWidth="2" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </summary>
      <div className="fixed inset-x-0 top-16 bottom-0 z-40 bg-night/98 backdrop-blur p-4 overflow-y-auto border-t border-line">
        <Links
          onNavigate={() => {
            document.querySelectorAll("details[open]").forEach((d) => d.removeAttribute("open"));
          }}
        />
      </div>
    </details>
  );
}
