"use client";

import { useMemo, useState, useTransition } from "react";
import { TRIVIA_LEVELS, levelName } from "@/lib/trivia";
import { scheduleDay, setTodayPaused } from "../actions";

export type DaySet = { community_day: string; difficulty: number; question_ids: string[]; source: "scheduled" | "auto"; paused: boolean };
export type PickQuestion = { id: string; text: string; difficulty: number; category_id: string | null };

const DAYS_AHEAD = 14;
const addDays = (iso: string, n: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 86_400_000).toISOString().slice(0, 10);
const fmt = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function ScheduleManager({ today, sets, questions }: { today: string; sets: DaySet[]; questions: PickQuestion[] }) {
  const [editing, setEditing] = useState<{ day: string; difficulty: number } | null>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const byKey = useMemo(() => new Map(sets.map((s) => [`${s.community_day}:${s.difficulty}`, s])), [sets]);
  const qById = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const days = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
  const todayPaused = sets.some((s) => s.community_day === today && s.paused);

  // Questions used in the 30 days before a given day (to warn about repeats).
  const recentlyUsed = (day: string) => {
    const from = addDays(day, -30);
    const used = new Set<string>();
    for (const s of sets) if (s.community_day >= from && s.community_day < day) s.question_ids.forEach((id) => used.add(id));
    return used;
  };

  const togglePause = () =>
    start(async () => {
      setErr("");
      const r = await setTodayPaused(!todayPaused);
      if (!r.ok) setErr(r.message ?? "That didn't work.");
    });

  return (
    <div className="flex flex-col gap-5">
      <div className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${todayPaused ? "border-lavender bg-warn-bg" : "border-line bg-surface"}`}>
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">Today · {fmt(today)}</span>
          <span className="text-[13px] text-muted">
            {todayPaused ? "Paused: members see “Back soon”. Anyone mid-set can finish." : "Live. Members can play all available levels."}
          </span>
        </span>
        <button type="button" onClick={togglePause} disabled={pending} className={`min-h-11 px-5 rounded-full font-semibold cursor-pointer disabled:opacity-60 ${todayPaused ? "bg-ink text-night" : "border border-line-3"}`}>
          {todayPaused ? "Resume today’s quiz" : "Pause today’s quiz"}
        </button>
      </div>
      {err && <p role="alert" className="text-[14px] text-rose">{err}</p>}

      {editing && (
        <DayEditor
          key={`${editing.day}:${editing.difficulty}`}
          day={editing.day}
          today={today}
          difficulty={editing.difficulty}
          current={byKey.get(`${editing.day}:${editing.difficulty}`)}
          questions={questions.filter((q) => q.difficulty === editing.difficulty)}
          recent={recentlyUsed(editing.day)}
          close={() => setEditing(null)}
        />
      )}

      <ul className="flex flex-col gap-2">
        {days.map((day) => {
          const locked = day <= today;
          return (
            <li key={day} className="rounded-2xl border border-line bg-surface p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-3 items-start">
              <span className="flex sm:flex-col gap-2 sm:gap-0.5 items-baseline">
                <span className="text-[15px] font-semibold">{fmt(day)}</span>
                <span className="font-mono text-[11px] text-faint">{day === today ? "TODAY · LIVE" : locked ? "LOCKED" : ""}</span>
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {TRIVIA_LEVELS.map((l) => {
                  const s = byKey.get(`${day}:${l.difficulty}`);
                  const state = s ? (s.source === "scheduled" ? "Scheduled" : "Auto-drawn") : "Auto";
                  return (
                    <button
                      key={l.difficulty}
                      type="button"
                      disabled={locked && !s}
                      onClick={() => setEditing({ day, difficulty: l.difficulty })}
                      className={`text-left rounded-xl border p-3 flex flex-col gap-1 cursor-pointer disabled:cursor-default disabled:opacity-50 ${s?.source === "scheduled" ? "border-lavender/60 bg-raised" : "border-line bg-night"}`}
                    >
                      <span className="flex justify-between gap-2">
                        <span className="text-[13px] font-semibold">{l.name}</span>
                        <span className={`font-mono text-[10px] uppercase px-1.5 py-0.5 rounded ${s?.source === "scheduled" ? "bg-ok-bg text-blue" : "bg-raised text-muted"}`}>{state}</span>
                      </span>
                      <span className="text-[12px] text-muted line-clamp-2">
                        {s ? s.question_ids.map((id) => qById.get(id)?.text ?? "(unpublished question)").join(" · ") : "Draws 5 questions when the day starts"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DayEditor({
  day,
  today,
  difficulty,
  current,
  questions,
  recent,
  close,
}: {
  day: string;
  today: string;
  difficulty: number;
  current?: DaySet;
  questions: PickQuestion[];
  recent: Set<string>;
  close: () => void;
}) {
  const [picked, setPicked] = useState<string[]>(current?.question_ids ?? []);
  const [search, setSearch] = useState("");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const locked = day <= today;
  const qById = new Map(questions.map((q) => [q.id, q]));

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 5 ? p : [...p, id]));
  const autoFill = () => {
    const fresh = questions.filter((q) => !recent.has(q.id) && !picked.includes(q.id));
    const pool = fresh.length >= 5 - picked.length ? fresh : questions.filter((q) => !picked.includes(q.id));
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    setPicked((p) => [...p, ...shuffled.slice(0, 5 - p.length).map((q) => q.id)]);
  };
  const save = (ids: string[] | null) =>
    start(async () => {
      setMsg(null);
      const r = await scheduleDay(day, difficulty, ids);
      if (!r.ok) return setMsg({ ok: false, text: r.message ?? "Couldn't save." });
      close();
    });

  const shown = questions.filter((q) => !search.trim() || q.text.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <section aria-label="Edit day" className="rounded-2xl border border-lavender/60 bg-surface p-4 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h2 className="text-[18px] font-semibold">
          {fmt(day)} · {levelName(difficulty)}
        </h2>
        <button type="button" onClick={close} className="min-h-10 px-4 rounded-full text-[13px] text-muted cursor-pointer">Close</button>
      </div>

      {locked ? (
        <ol className="flex flex-col gap-1.5 list-decimal pl-5 text-[14px]">
          {(current?.question_ids ?? []).map((id) => <li key={id}>{qById.get(id)?.text ?? "(question no longer published)"}</li>)}
        </ol>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-muted">Today’s 5 ({picked.length}/5)</span>
            {picked.length === 0 && <span className="text-[14px] text-faint">Nothing picked: the day stays on Auto.</span>}
            <ol className="flex flex-col gap-1.5">
              {picked.map((id, i) => (
                <li key={id} className="flex items-center gap-2 p-2 rounded-xl bg-night border border-line text-[14px]">
                  <span className="font-mono text-[12px] text-faint w-5">{i + 1}</span>
                  <span className="flex-1">{qById.get(id)?.text}</span>
                  {recent.has(id) && <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-warn-bg text-lavender">USED IN LAST 30 DAYS</span>}
                  <button type="button" aria-label="Remove" onClick={() => toggle(id)} className="w-9 h-9 rounded-lg text-rose cursor-pointer">✕</button>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={autoFill} disabled={picked.length >= 5} className="min-h-10 px-4 rounded-full border border-line-3 text-[13px] font-semibold cursor-pointer disabled:opacity-40">
              Auto-fill the rest
            </button>
            <button type="button" onClick={() => setPicked([])} className="min-h-10 px-4 rounded-full text-[13px] text-muted cursor-pointer">Clear</button>
          </div>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${questions.length} published ${levelName(difficulty)} questions`} aria-label="Search questions" className="w-full min-h-11 px-3 rounded-xl bg-night border border-line text-[15px]" />
          <ul className="flex flex-col gap-1 max-h-72 overflow-y-auto pr-1">
            {shown.map((q) => {
              const on = picked.includes(q.id);
              return (
                <li key={q.id}>
                  <button type="button" onClick={() => toggle(q.id)} aria-pressed={on} disabled={!on && picked.length >= 5} className={`w-full text-left flex items-center gap-2 p-2 rounded-xl text-[14px] cursor-pointer disabled:opacity-40 ${on ? "bg-raised" : "hover:bg-night"}`}>
                    <span className={`w-5 h-5 rounded-md border-2 shrink-0 ${on ? "bg-lavender border-lavender" : "border-line-3"}`} aria-hidden />
                    <span className="flex-1">{q.text}</span>
                    {recent.has(q.id) && <span className="font-mono text-[10px] text-lavender">RECENT</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {msg && <p role="alert" className="text-[14px] text-rose">{msg.text}</p>}
          <div className="flex flex-wrap gap-2 pt-3 border-t border-line">
            <button type="button" disabled={pending || picked.length !== 5} onClick={() => save(picked)} className="min-h-11 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer disabled:opacity-40">
              {pending ? "Saving…" : "Schedule these 5"}
            </button>
            {current && (
              <button type="button" disabled={pending} onClick={() => save(null)} className="min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer">
                Back to Auto
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
