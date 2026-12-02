"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const TABS = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/song-wars", label: "Song Wars", icon: VsIcon },
  { href: "/trivia", label: "Trivia", icon: QIcon },
  { href: "/polls", label: "Polls", icon: BallotIcon },
  { href: "/me", label: "Me", icon: MeIcon },
] as const;

type IsActive = (href: string) => boolean;
const none: IsActive = () => false;

/** The active highlight reads the URL, which is request-time data on
 *  dynamic routes, so it streams in behind Suspense. */
function WithActive({ render }: { render: (isActive: IsActive) => React.ReactNode }) {
  return <Suspense fallback={render(none)}><ActiveFromPath render={render} /></Suspense>;
}
function ActiveFromPath({ render }: { render: (isActive: IsActive) => React.ReactNode }) {
  const path = usePathname();
  return render((href) => path === href || path.startsWith(href + "/"));
}

/** Desktop top-bar links (≥ 1024px). */
export function DesktopNav() {
  return <WithActive render={(isActive) => <DesktopLinks isActive={isActive} />} />;
}

function DesktopLinks({ isActive }: { isActive: IsActive }) {
  return (
    <nav aria-label="Main" className="hidden lg:flex items-center gap-1 font-mono text-[13px] font-semibold tracking-[0.06em]">
      {TABS.filter((t) => t.href !== "/me").map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={isActive(t.href) ? "page" : undefined}
          className={`px-3 py-2 rounded-full no-underline uppercase hover:text-lavender ${
            isActive(t.href) ? "text-lavender" : ""
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Phone + tablet bottom tab bar (< 1024px). */
export function BottomTabs() {
  return <WithActive render={(isActive) => <TabBar isActive={isActive} />} />;
}

function TabBar({ isActive }: { isActive: IsActive }) {
  return (
    <nav
      aria-label="Main"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[#1a1735]/90 backdrop-blur-md"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid grid-cols-5 max-w-[560px] mx-auto">
        {TABS.map((t) => {
          const active = isActive(t.href);
          const Icon = t.icon;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[60px] px-0.5 no-underline font-mono text-[9.5px] min-[400px]:text-[10px] font-semibold tracking-[0.04em] uppercase text-center leading-tight whitespace-nowrap ${
                  active ? "text-lavender" : "text-muted"
                }`}
              >
                <Icon active={active} />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type IconProps = { active: boolean };
const stroke = (a: boolean) => (a ? "#B69AFF" : "#AAA1C4");

function HomeIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke={stroke(active)} strokeWidth="1.8" strokeLinejoin="round">
      <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" fill={active ? "rgba(182,154,255,.18)" : "none"} />
    </svg>
  );
}
function VsIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke={stroke(active)} strokeWidth="1.8" strokeLinecap="round">
      <rect x="3" y="5" width="7" height="14" rx="2" />
      <rect x="14" y="5" width="7" height="14" rx="2" fill={active ? "rgba(182,154,255,.18)" : "none"} />
    </svg>
  );
}
function QIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke={stroke(active)} strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" fill={active ? "rgba(182,154,255,.18)" : "none"} />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6V14M12 17.5h.01" />
    </svg>
  );
}
function BallotIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke={stroke(active)} strokeWidth="1.8" strokeLinejoin="round">
      <path d="M3 7l9 6 9-6M3 7v11h18V7z" fill={active ? "rgba(182,154,255,.18)" : "none"} />
    </svg>
  );
}
function MeIcon({ active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke={stroke(active)} strokeWidth="1.8">
      <rect x="6" y="3" width="12" height="18" rx="2" fill={active ? "rgba(182,154,255,.18)" : "none"} />
      <circle cx="12" cy="10" r="2.5" />
      <path d="M8.5 16.5h7" strokeLinecap="round" />
    </svg>
  );
}
