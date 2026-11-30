"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signUp, type FormState } from "@/app/actions/auth";
import { MEMBERS, PLANETS, planetBySlug, memberName } from "@/lib/constants";
import { Planet } from "@/components/art";
import { Photocard, Toploader } from "@/components/photocard";
import { StickOrb } from "./stick-colour";

const QUIZ = ["I purple you", "See you tomorrow", "Let’s dance"];
const label = "font-mono text-[12px] font-semibold tracking-[0.12em] uppercase";
const underline =
  "min-h-11 px-0.5 border-0 border-b-2 border-night bg-transparent text-night outline-offset-2 w-full";

export function JoinForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});
  const [nick, setNick] = useState(state.values?.nickname ?? "");
  const [planet, setPlanet] = useState<string>(PLANETS[0].slug);
  const [bias, setBias] = useState<string | null>(null);
  const [wrecker, setWrecker] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<number | null>(null);

  const pickMember = (slug: string) => {
    if (bias === slug) return setBias(null);
    if (wrecker === slug) return setWrecker(null);
    if (bias === null) return setBias(slug);
    setWrecker(slug);
  };

  const p = planetBySlug(planet);
  const nickShown = nick.trim() || "YourNickname";
  const biasTag = bias ? `${memberName(bias)!.toUpperCase()} BIASED` : "NO BIAS YET";
  const err = state.fieldErrors ?? {};

  if (state.ok && state.message === "check-email") {
    return (
      <div className="au-paper relative rounded-lg bg-paper text-night p-6 sm:p-10 flex flex-col gap-4 shadow-[0_30px_60px_rgba(0,0,0,.35)]" role="status">
        <span aria-hidden className="absolute -top-3 left-12 w-[120px] h-[26px] bg-lavender/70 -rotate-3" />
        <span className={label}>FORM 0613 · RECEIVED</span>
        <h2 className="display text-[36px] sm:text-[48px] leading-[0.95]">
          Check your <span className="serif-i">inbox</span>, {state.values?.nickname}
        </h2>
        <p className="text-[16px] leading-relaxed text-ink-soft max-w-[52ch]">
          We sent a link to <strong className="text-night">{state.values?.email}</strong>. Tap it to confirm your email and
          your ARMY ID is ready. The link opens your Universe.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 items-start">
      {/* Phone/tablet: compact live preview above the form */}
      <div className="lg:hidden w-full flex items-center gap-4 rounded-2xl border border-line bg-surface p-3" aria-label="Your ARMY ID preview">
        <Photocard size="sm" nickname={nickShown} planet={planet} subtitle={`planet ${p.name.toLowerCase()}`} tagRight={biasTag} />
        <div className="flex flex-col gap-1 min-w-0">
          <span className="eyebrow text-muted">LIVE PREVIEW</span>
          <span className="text-[14px] leading-snug text-muted">
            Your nickname and planet are public. Your email and your votes stay private.
          </span>
        </div>
      </div>

      <form
        action={action}
        className="au-paper relative w-full lg:flex-[999_1_600px] min-w-0 rounded-lg bg-paper text-night p-5 sm:p-10 flex flex-col gap-7 shadow-[0_30px_60px_rgba(0,0,0,.35)]"
        noValidate
      >
        <span aria-hidden className="absolute -top-3 left-8 sm:left-12 w-[120px] h-[26px] bg-lavender/70 -rotate-3" />
        <div className="flex flex-wrap justify-between items-end gap-3 pb-4 border-b-2 border-night">
          <h2 className="display text-[34px] sm:text-[52px] leading-[0.95]">
            ARMY ID <span className="serif-i">application</span>
          </h2>
          <span className="eyebrow">FORM 0613 · FREE</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="au-nick" className={label}>01 · Nickname in the group</label>
          <input
            id="au-nick"
            name="nickname"
            value={nick}
            onChange={(e) => setNick(e.target.value.slice(0, 20))}
            maxLength={20}
            autoComplete="username"
            placeholder="e.g. MoonChild_7"
            aria-invalid={Boolean(err.nickname)}
            aria-describedby="au-nick-help"
            className={`${underline} min-h-[52px] font-display font-bold text-[24px] sm:text-[28px] tracking-[-0.02em]`}
          />
          <span id="au-nick-help" className={`text-[13px] ${err.nickname ? "text-[#B0306A] font-semibold" : "text-ink-soft"}`}>
            {err.nickname ?? "This is all other ARMY will ever see. 3–20 letters, numbers or underscores."}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="au-email" className={label}>02 · Email</label>
            <input
              id="au-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              defaultValue={state.values?.email}
              placeholder="you@example.com"
              aria-invalid={Boolean(err.email)}
              className={`${underline} font-medium text-[17px]`}
            />
            {err.email && <span className="text-[13px] text-[#B0306A] font-semibold">{err.email}</span>}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="au-pass" className={label}>03 · Password</label>
            <input
              id="au-pass"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="8+ characters"
              aria-invalid={Boolean(err.password)}
              className={`${underline} font-medium text-[17px]`}
            />
            {err.password && <span className="text-[13px] text-[#B0306A] font-semibold">{err.password}</span>}
          </div>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className={`${label} mb-3`}>04 · Home planet</legend>
          <input type="hidden" name="planet" value={planet} />
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2.5">
            {PLANETS.map((pl) => {
              const on = pl.slug === planet;
              return (
                <button
                  key={pl.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPlanet(pl.slug)}
                  className="flex flex-col items-center gap-1 sm:w-[86px] px-1 pt-2.5 pb-2 rounded-[14px] font-mono text-[11px] font-semibold cursor-pointer"
                  style={{ border: `2px solid ${on ? "#10111B" : "transparent"}`, background: on ? "#FFFFFF" : "transparent" }}
                >
                  <Planet c1={pl.c1} c2={pl.c2} size={40} />
                  {pl.name}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2.5">
          <legend className={`${label} mb-1`}>05 · Bias, then bias wrecker</legend>
          <p className="text-[13px] text-ink-soft mb-2">Tap once for your bias, tap another for your wrecker. Optional.</p>
          <input type="hidden" name="bias" value={bias ?? ""} />
          <input type="hidden" name="wrecker" value={wrecker ?? ""} />
          <div className="flex flex-wrap gap-2 pt-2">
            {MEMBERS.map((m) => {
              const isB = bias === m.slug;
              const isW = wrecker === m.slug;
              return (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => pickMember(m.slug)}
                  aria-label={m.name + (isB ? ", your bias" : isW ? ", your bias wrecker" : "")}
                  aria-pressed={isB || isW}
                  className="relative min-h-11 px-4 rounded-full border-2 border-night text-night font-bold text-[14px] cursor-pointer"
                  style={{ background: isB ? "#E9A7C7" : isW ? "#829BFF" : "transparent" }}
                >
                  {m.name}
                  {(isB || isW) && (
                    <span className="absolute -top-3 -right-1.5 px-1.5 py-0.5 rounded-md bg-night text-ink font-mono text-[9px] font-semibold tracking-[0.08em]">
                      {isB ? "BIAS" : "WRECKER"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {err.wrecker && <span className="text-[13px] text-[#B0306A] font-semibold">{err.wrecker}</span>}
        </fieldset>

        <fieldset className="p-4 sm:p-5 rounded-[14px] border-2 border-dashed border-night flex flex-col gap-3">
          <legend className={`${label} px-2`}>06 · Quick ARMY check</legend>
          <p className="serif-i text-[22px] sm:text-[24px]">What does “Borahae” mean?</p>
          <div className="flex flex-wrap gap-2">
            {QUIZ.map((q, i) => {
              const on = quiz === i;
              return (
                <button
                  key={q}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setQuiz(i)}
                  className="min-h-11 px-4 rounded-xl border-2 border-night text-night font-semibold text-[14px] cursor-pointer"
                  style={{ background: on ? (i === 0 ? "#829BFF" : "#E9A7C7") : "transparent" }}
                >
                  {q}
                </button>
              );
            })}
          </div>
          <p role="status" className="min-h-5 text-[14px] font-semibold">
            {quiz === 0 ? "✓ Correct. Borahae means “I purple you”. Welcome home." : quiz !== null ? "✕ Not quite, try another one." : ""}
          </p>
        </fieldset>

        {state.message && !state.ok && (
          <p role="alert" className="rounded-xl bg-rose/40 border-2 border-night px-4 py-3 text-[14px] font-semibold">
            {state.message}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4 pt-2 border-t-2 border-night">
          <span className="text-[14px] text-ink-soft">
            Already have an ID?{" "}
            <Link href="/login" className="text-night font-semibold underline">
              Log in
            </Link>
          </span>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center justify-center gap-3 min-h-14 pl-1.5 pr-6 rounded-full bg-night text-ink font-semibold text-[16px] cursor-pointer disabled:opacity-60"
          >
            <StickOrb bg="bg-surface" />
            {pending ? "Printing…" : "Print my ARMY ID"}
          </button>
        </div>
      </form>

      {/* Desktop: sticky live preview beside the form */}
      <aside aria-label="Your ARMY ID preview" className="hidden lg:flex flex-[1_1_320px] min-w-0 flex-col items-center gap-4 sticky top-24">
        <span className="eyebrow text-muted">LIVE PREVIEW</span>
        <Toploader>
          <Photocard nickname={nickShown} planet={planet} subtitle={`planet ${p.name.toLowerCase()} · new recruit`} tagRight={biasTag} />
          <span aria-hidden className="absolute -left-6 top-[70px] px-2.5 py-1.5 rounded-lg bg-rose text-night font-mono text-[11px] font-semibold tracking-[0.1em] -rotate-10">
            NEW ✦
          </span>
        </Toploader>
        <p className="max-w-[300px] text-center text-[14px] leading-normal text-muted">
          Your nickname and planet are public. Your email and your votes stay private.
        </p>
      </aside>
    </div>
  );
}
