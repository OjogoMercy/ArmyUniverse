"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { answerTrivia, nextTrivia, startTrivia } from "@/app/actions/trivia";
import { Lightstick } from "@/components/art";
import { Avatar } from "@/components/avatar";
import { levelInfo, REWARDS } from "@/lib/constants";
import { celebrateStardust } from "@/lib/stardust";
import { publicImageUrl } from "@/lib/images";
import { SECONDS_PER_QUESTION, TRIVIA_LEVELS, levelName, type AttemptView, type TriviaToday } from "@/lib/trivia";

const LETTERS = ["A", "B", "C", "D"];
const CHIPS = ["#B69AFF", "#72B8FF", "#F28BC5", "#F5F0FF"];
const WORD = "BORAHAE";

/** First level still playable today (skipping any just finished). */
function nextLevel(today: TriviaToday, alsoPlayed?: number) {
  const avail = today.available ?? [];
  const played = new Set(today.played_today.map((p) => p.difficulty));
  if (alsoPlayed) played.add(alsoPlayed);
  return [1, 2, 3].find((d) => avail.includes(d) && !played.has(d)) ?? 1;
}

export function TriviaGame({ today }: { today: TriviaToday }) {
  const [view, setView] = useState<AttemptView | null>(today.active);
  const [streak, setStreak] = useState(today.streak);
  const [level, setLevel] = useState<number>(() => nextLevel(today));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const begin = () =>
    start(async () => {
      setError("");
      const r = await startTrivia(level);
      if (r.ok) setView(r.view);
      else setError(r.error);
    });

  const phase = !view ? "start" : view.finished ? "done" : "play";

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      <section aria-label="Trivia game" className="flex-1 min-w-0 w-full">
        {phase === "start" && (
          <StartPanel today={today} level={level} setLevel={setLevel} begin={begin} pending={pending} error={error} />
        )}
        {phase === "play" && view && (
          <PlayPanel
            key={view.id}
            view={view}
            setView={setView}
            onFinished={(v) => {
              if (typeof v.streak === "number") setStreak(v.streak);
              if (v.scored) celebrateStardust(v.stardust);
            }}
          />
        )}
        {phase === "done" && view && (
          <DonePanel
            view={view}
            streak={streak}
            reset={() => {
              setLevel(nextLevel(today, view.difficulty));
              setView(null);
            }}
          />
        )}
      </section>
      <aside className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4">
        <Bracelet streak={streak} />
        <Chart board={today.board} />
      </aside>
    </div>
  );
}

function StartPanel({
  today,
  level,
  setLevel,
  begin,
  pending,
  error,
}: {
  today: TriviaToday;
  level: number;
  setLevel: (d: number) => void;
  begin: () => void;
  pending: boolean;
  error: string;
}) {
  const played = today.played_today;
  const scoredToday = played.find((p) => p.scored);
  const avail = today.available ?? [];
  const remaining = [1, 2, 3].filter((d) => avail.includes(d) && !played.some((p) => p.difficulty === d));
  const chosenPlayed = played.some((p) => p.difficulty === level);

  if (today.paused) {
    return (
      <div className="rounded-[28px] surface-trivia border border-blue/40 p-6 sm:p-8 flex flex-col gap-2" role="status">
        <span className="eyebrow text-blue">BACK SOON</span>
        <p className="text-[17px]">Today’s quiz is paused for a moment. Your streak is safe. Check back shortly.</p>
      </div>
    );
  }

  return (
    <div className="rounded-[28px] surface-trivia border border-blue/25 p-5 sm:p-8 flex flex-col gap-6 shadow-[0_20px_50px_rgb(10_20_50/0.35)]">
      {scoredToday && (
        <div className="rounded-2xl bg-paper text-night p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2" role="status">
          <span className="flex flex-col">
            <span className="font-mono text-[11px] tracking-[0.12em]">TODAY’S SET · {levelName(scoredToday.difficulty).toUpperCase()}</span>
            <span className="text-[16px] font-semibold">
              {scoredToday.correct}/5 · {scoredToday.score} pts · +{scoredToday.stardust} Stardust
            </span>
          </span>
          <span className="text-[13px]">{remaining.length ? "Practise another level below (no Stardust)." : "Come back tomorrow for a new set."}</span>
        </div>
      )}
      <span className="eyebrow text-muted">PICK YOUR LEVEL</span>
      <div role="radiogroup" aria-label="Difficulty" className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {TRIVIA_LEVELS.map((l, i) => {
          const sel = level === l.difficulty;
          const done = played.find((p) => p.difficulty === l.difficulty);
          const unavailable = !avail.includes(l.difficulty);
          const bg = sel ? ["bg-paper", "bg-blue", "bg-lavender"][i] + " text-night" : "bg-night text-ink";
          return (
            <button
              key={l.difficulty}
              type="button"
              role="radio"
              aria-checked={sel}
              disabled={unavailable || Boolean(done)}
              onClick={() => setLevel(l.difficulty)}
              className={`${bg} flex flex-col gap-3 p-4 rounded-2xl border-2 text-left cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${sel ? "border-ink" : "border-line"} ${["md:-rotate-2", "md:rotate-1", "md:-rotate-1"][i]}`}
            >
              <span className="flex justify-between items-center font-mono text-[11px] font-semibold tracking-[0.12em]">
                LEVEL 0{l.difficulty}
                <span className="flex gap-0.5" aria-hidden>
                  {[0, 1, 2].map((k) => (
                    <Lightstick key={k} color={k < l.difficulty ? (sel ? "#17152E" : "#B69AFF") : "transparent"} width={7} glow="none" />
                  ))}
                </span>
              </span>
              <span className="display text-[24px] leading-none">{l.name}</span>
              <span className="text-[14px] opacity-80">{l.desc}</span>
              <span className="font-mono text-[11px] font-semibold tracking-[0.08em]">
                {done ? (done.scored ? "PLAYED TODAY ✓" : "PRACTISED ✓") : unavailable ? "NOT ENOUGH QUESTIONS YET" : `+${l.pts} PER CORRECT`}
              </span>
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="text-[14px] text-rose">{error}</p>}
      {remaining.length > 0 && !chosenPlayed && (
        <button
          type="button"
          onClick={begin}
          disabled={pending}
          className="self-stretch sm:self-start inline-flex items-center justify-center gap-3 min-h-14 pl-1.5 pr-6 rounded-full bg-ink text-night font-semibold text-[16px] cursor-pointer disabled:opacity-60"
        >
          <span className="w-11 h-11 rounded-full bg-night flex items-center justify-center" aria-hidden>
            <Lightstick color="#B69AFF" width={15} />
          </span>
          {pending ? "Loading…" : scoredToday ? "Practise this level" : "Start today’s set"}
          {!scoredToday && (
            <span className="font-mono text-[12px] text-[#6B4FD0]">up to +{REWARDS.triviaComplete + 5 * REWARDS.triviaCorrect}</span>
          )}
        </button>
      )}
    </div>
  );
}

function PlayPanel({
  view,
  setView,
  onFinished,
}: {
  view: AttemptView;
  setView: (v: AttemptView) => void;
  onFinished: (v: AttemptView) => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const q = view.question!;
  const answered = Boolean(view.result);
  const [left, setLeft] = useState(() => Math.ceil(q.time_left));
  const deadline = useRef(0);
  const submitted = useRef(false);

  const submit = useCallback(
    (pick: number | null) => {
      if (submitted.current) return;
      submitted.current = true;
      start(async () => {
        const r = await answerTrivia(view.id, pick);
        if (r.ok) setView(r.view);
        else {
          submitted.current = false;
          setError(r.error);
        }
      });
    },
    [view.id, setView],
  );

  // Countdown from the server's time_left for this question.
  useEffect(() => {
    if (answered) return;
    submitted.current = false;
    deadline.current = performance.now() + q.time_left * 1000;
    const iv = setInterval(() => {
      const s = Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000));
      setLeft(s);
      if (s <= 0) {
        clearInterval(iv);
        submit(null);
      }
    }, 250);
    return () => clearInterval(iv);
  }, [view.index, answered, q.time_left, submit]);

  const next = () =>
    start(async () => {
      setError("");
      const r = await nextTrivia(view.id);
      if (!r.ok) return setError(r.error);
      setLeft(SECONDS_PER_QUESTION);
      if (r.view.finished) onFinished(r.view);
      setView(r.view);
    });

  const C = 2 * Math.PI * 30;
  const shownLeft = answered ? 0 : left;
  const res = view.result;
  const feedback = !res
    ? ""
    : res.picked === null
      ? `Time’s up! It was ${q.options[res.answer_index]}.`
      : res.is_correct
        ? `Yes! +${res.points} with the speed bonus.`
        : `So close. It was ${q.options[res.answer_index]}.`;
  const img = publicImageUrl("content-images", q.image_path);

  return (
    <div className="rounded-[28px] surface-trivia border border-blue/25 p-5 sm:p-8 flex flex-col gap-5 shadow-[0_20px_50px_rgb(10_20_50/0.35)]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-1.5" aria-label={`Question ${view.index + 1} of 5`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="w-7 sm:w-9 h-2 rounded-full"
              style={{ background: i < view.history.length ? (view.history[i] ? "#F5F0FF" : "#F28BC5") : i === view.index ? "#B69AFF" : "#393160" }}
            />
          ))}
        </div>
        <span className="font-mono text-[11px] sm:text-[12px] tracking-[0.08em] text-muted text-right">
          {levelName(view.difficulty).toUpperCase()} · SCORE <strong className="text-ink">{view.score}</strong>
          {!view.scored && " · PRACTICE"}
        </span>
      </div>

      <div className="flex items-start gap-4">
        <div className="relative w-[68px] h-[68px] shrink-0" role="timer" aria-label={`${shownLeft} seconds left`}>
          <svg viewBox="0 0 68 68" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="34" cy="34" r="30" fill="none" stroke="#393160" strokeWidth="5" />
            <circle
              cx="34"
              cy="34"
              r="30"
              fill="none"
              stroke={shownLeft > 5 ? "#B69AFF" : "#F28BC5"}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - shownLeft / SECONDS_PER_QUESTION)}
              style={{ transition: "stroke-dashoffset .25s linear" }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center display text-[24px] tabular-nums">{shownLeft}</span>
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <span className="eyebrow text-muted">QUESTION 0{view.index + 1} / 05</span>
          <h2 className="display text-[24px] sm:text-[32px] leading-[1.05] tracking-[-0.03em]">{q.text}</h2>
        </div>
      </div>

      {img && (
        <div className="relative w-full max-w-[520px] aspect-[16/9] rounded-2xl overflow-hidden border border-line">
          <Image src={img} alt={q.image_alt || ""} fill sizes="(max-width: 640px) 100vw, 520px" className="object-cover" />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {q.options.map((text, i) => {
          const isRight = res && i === res.answer_index;
          const isMine = res && res.picked === i;
          const cls = !res
            ? "border-line bg-night hover:border-line-3"
            : isRight
              ? "border-ink bg-ink text-night"
              : isMine
                ? "border-rose bg-err-bg"
                : "border-line bg-night opacity-45";
          return (
            <button
              key={i}
              type="button"
              disabled={answered || pending}
              onClick={() => submit(i)}
              className={`relative flex items-center gap-3 min-h-14 px-3 py-2.5 rounded-2xl border-2 text-left text-[16px] font-semibold cursor-pointer disabled:cursor-default ${cls}`}
            >
              <span className="w-8 h-8 rounded-lg flex items-center justify-center font-mono text-[13px] text-night shrink-0" style={{ background: CHIPS[i] }}>
                {LETTERS[i]}
              </span>
              <span className="flex-1">{text}</span>
              {(isRight || isMine) && (
                <span className={`absolute -top-2.5 right-3 px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold tracking-[0.08em] text-night ${isRight ? "bg-blue" : "bg-rose"}`}>
                  {isRight ? "✓ CORRECT" : "YOUR ANSWER"}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 min-h-12">
        <div className="flex flex-col gap-1" role="status">
          <p className={`text-[16px] font-semibold ${res?.is_correct ? "text-ink" : "text-rose"}`}>{feedback}</p>
          {res?.explanation && <p className="text-[14px] text-muted max-w-[60ch]">{res.explanation}</p>}
          {error && <p role="alert" className="text-[14px] text-rose">{error}</p>}
        </div>
        {answered && (
          <button type="button" onClick={next} disabled={pending} className="shrink-0 min-h-12 px-6 rounded-full bg-ink text-night font-semibold cursor-pointer disabled:opacity-60">
            {view.index < 4 ? "Next question →" : "See my results"}
          </button>
        )}
      </div>
    </div>
  );
}

function DonePanel({ view, streak, reset }: { view: AttemptView; streak: number; reset: () => void }) {
  const line =
    view.correct >= 4 ? "a certified Golden ARMY moment." : view.correct >= 2 ? "solid. the bracelet grows anyway." : "every ARMY starts somewhere.";
  const unlocked = view.scored && streak === 7;
  return (
    <div className="flex flex-col md:flex-row gap-4">
      <div className="flex-1 rounded-[28px] bg-[linear-gradient(140deg,#eaf4ff,#f5f0ff_60%,#ece3ff)] text-night p-6 sm:p-8 flex flex-col gap-2 -rotate-1 shadow-[0_16px_40px_rgb(114_184_255/0.2)]">
        <span className="font-mono text-[11px] tracking-[0.12em]">
          {view.scored ? "TODAY’S SET" : "PRACTICE"} · {levelName(view.difficulty).toUpperCase()}
        </span>
        <span className="display text-[88px] leading-none">{view.correct}/5</span>
        <span className="serif-i text-[22px]">{line}</span>
      </div>
      <div className="flex-1 rounded-[28px] bg-surface border border-line p-6 sm:p-8 flex flex-col gap-3">
        <span className="display text-[40px] leading-none">
          {view.score} <span className="serif-i text-[22px] text-muted">points</span>
        </span>
        <span className="text-[16px]">
          {view.scored ? (
            <>
              <strong className="text-lavender">+{view.stardust} Stardust</strong> · bracelet day {streak}
            </>
          ) : (
            "Practice sets don’t earn Stardust or move the chart."
          )}
        </span>
        {unlocked && (
          <span className="text-[15px]">
            Your bracelet is complete. 7 days in a row unlocked the <strong>Halo effect</strong> for your lightstick.
          </span>
        )}
        <div className="flex flex-wrap gap-2 mt-auto pt-2">
          <button type="button" onClick={reset} className="min-h-12 px-5 rounded-full bg-ink text-night font-semibold cursor-pointer">
            Practise another level
          </button>
          <Link href="/home" className="inline-flex items-center min-h-12 px-5 rounded-full border border-line-3 font-semibold no-underline">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

function Bracelet({ streak }: { streak: number }) {
  const earned = streak === 0 ? 0 : ((streak - 1) % 7) + 1;
  return (
    <div className="rounded-[22px] bg-surface border border-line p-5 flex flex-col gap-3">
      <div className="flex justify-between items-baseline">
        <span className="eyebrow text-muted">STREAK BRACELET</span>
        <span className="font-mono text-[13px] text-lavender">{streak} {streak === 1 ? "day" : "days"}</span>
      </div>
      <span role="img" aria-label={`Streak bracelet: ${earned} of 7 letters of BORAHAE`} className="flex items-center justify-between">
        {WORD.split("").map((ch, i) => (
          <span key={i} className="flex items-center">
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-[14px] font-bold ${i < earned ? "bg-ink text-night" : "border-2 border-dashed border-line-3 text-transparent"}`}
            >
              {ch}
            </span>
            {i < WORD.length - 1 && <span className="w-2 h-2 rounded-full mx-0.5" style={{ background: ["#B69AFF", "#72B8FF", "#FFFFFF"][i % 3] }} />}
          </span>
        ))}
      </span>
      <span className="text-[13px] text-muted">One letter bead per day. Spell BORAHAE to unlock the Halo, keep going 30 days for the Moon charm.</span>
    </div>
  );
}

function Chart({ board }: { board: TriviaToday["board"] }) {
  return (
    <div className="rounded-[22px] bg-surface border border-line p-5 flex flex-col gap-3">
      <div className="flex justify-between items-baseline">
        <h2 className="display text-[26px]">
          The <span className="serif-i text-lavender">chart</span>
        </h2>
        <span className="font-mono text-[11px] tracking-[0.1em] text-muted">WEEKLY · RESETS SUN</span>
      </div>
      {board.length === 0 && <p className="text-[14px] text-muted">No scores yet this week. Be the first.</p>}
      <ol className="flex flex-col gap-1">
        {board.map((r) => (
          <li
            key={r.nickname}
            className={`grid grid-cols-[28px_24px_28px_1fr_auto] items-center gap-2 px-2 py-1.5 rounded-xl ${r.me ? "bg-ink text-night font-semibold" : ""}`}
          >
            <span className="font-mono text-[12px]">{String(r.rank).padStart(2, "0")}</span>
            <span
              className="font-mono text-[11px]"
              aria-label={r.move === null ? "new" : r.move > 0 ? `up ${r.move}` : r.move < 0 ? `down ${-r.move}` : "no change"}
              style={{ color: r.me ? undefined : r.move && r.move > 0 ? "#72B8FF" : r.move && r.move < 0 ? "#F28BC5" : "#AAA1C4" }}
            >
              {r.move === null ? "NEW" : r.move > 0 ? `▲${r.move}` : r.move < 0 ? `▼${-r.move}` : "—"}
            </span>
            <Avatar avatarPath={r.avatar_path} planet="lilac-moon" nickname={r.nickname} size={26} />
            <span className="truncate text-[14px]">
              {r.nickname} <span aria-hidden>{levelInfo(r.level).emoji}</span>
              {r.me ? " · you" : ""}
            </span>
            <span className="font-mono text-[13px]">{r.points.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
