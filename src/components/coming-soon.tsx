import Link from "next/link";

/** Placeholder for member pages built in later scopes. */
export function ComingSoon({ title, accent, body, scope, bg }: { title: string; accent: string; body: string; scope: string; bg: string }) {
  return (
    <main className="mx-auto max-w-[1280px] px-4 sm:px-8 py-10 sm:py-16 flex flex-col gap-8">
      <h1 className="flex flex-col gap-2">
        <span className="display text-[clamp(52px,12vw,140px)] leading-[0.85] tracking-[-0.06em]">{title}</span>
        <span className="serif-i text-[clamp(22px,3vw,34px)] text-muted">{accent}</span>
      </h1>
      <div className={`${bg} text-night rounded-[22px] p-6 sm:p-8 max-w-[640px] flex flex-col gap-4 -rotate-1`}>
        <span className="eyebrow">ADMIT ONE · OPENING SOON · {scope}</span>
        <p className="text-[17px] leading-relaxed">{body}</p>
        <Link href="/home" className="self-start inline-flex items-center min-h-12 px-6 rounded-full bg-night text-ink no-underline font-semibold">
          Back to Home
        </Link>
      </div>
    </main>
  );
}
