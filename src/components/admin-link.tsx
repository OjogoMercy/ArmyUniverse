import Link from "next/link";
import { getMemberStatus } from "@/lib/dal";

/** Header shortcut to the Control Centre. Renders nothing for regular members;
 *  /admin itself is still guarded by requireAdmin. */
export async function AdminLink() {
  const me = await getMemberStatus();
  if (me?.role !== "admin") return null;
  return (
    <Link
      href="/admin"
      aria-label="Control Centre"
      className="inline-flex items-center gap-2 h-11 px-3 sm:px-4 rounded-full border border-lavender/40 bg-lavender/10 text-lavender no-underline font-mono text-[12px] font-semibold tracking-[0.06em] hover:bg-lavender/20"
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
        <circle cx="16" cy="6" r="2" />
        <circle cx="10" cy="12" r="2" />
        <circle cx="18" cy="18" r="2" />
      </svg>
      <span className="hidden sm:inline">ADMIN</span>
    </Link>
  );
}
