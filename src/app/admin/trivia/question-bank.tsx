"use client";

import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { ContentImageField } from "@/components/image-picker";
import { publicImageUrl } from "@/lib/images";
import { TRIVIA_LEVELS, levelName, type Question } from "@/lib/trivia";
import { deleteQuestion, importQuestions, saveQuestion, setQuestionStatus, type QuestionInput } from "./actions";

export type QuestionStat = { question_id: string; times_used: number; answers: number; pct_correct: number | null; last_used: string | null };
type Category = { id: string; name: string };

const input = "w-full min-h-11 px-3 rounded-xl bg-night border border-line text-ink text-[15px] focus:border-lavender";
const label = "text-[13px] font-semibold text-muted";
const STATUS_CLS: Record<string, string> = {
  published: "bg-ok-bg text-blue",
  draft: "bg-raised text-muted",
  archived: "bg-night text-faint border border-line",
};

const EMPTY: QuestionInput = {
  difficulty: 1,
  category_id: "",
  text: "",
  options: ["", "", "", ""],
  answer_index: 0,
  explanation: "",
  image_path: null,
  image_alt: "",
  status: "published",
};

export function QuestionBank({ questions, stats, categories }: { questions: Question[]; stats: QuestionStat[]; categories: Category[] }) {
  const [editing, setEditing] = useState<QuestionInput | null>(null);
  const [importing, setImporting] = useState(false);
  const [level, setLevel] = useState<0 | 1 | 2 | 3>(0);
  const [status, setStatus] = useState<"active" | "published" | "draft" | "archived">("active");
  const [cat, setCat] = useState("");
  const [search, setSearch] = useState("");
  const statOf = useMemo(() => new Map(stats.map((s) => [s.question_id, s])), [stats]);
  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const published = [1, 2, 3].map((d) => questions.filter((q) => q.difficulty === d && q.status === "published").length);
  const shown = questions.filter(
    (q) =>
      (level === 0 || q.difficulty === level) &&
      (status === "active" ? q.status !== "archived" : q.status === status) &&
      (!cat || q.category_id === cat) &&
      (!search.trim() || `${q.text} ${q.options.join(" ")}`.toLowerCase().includes(search.trim().toLowerCase())),
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {TRIVIA_LEVELS.map((l, i) => (
          <div key={l.difficulty} className="rounded-2xl border border-line bg-surface p-4 flex items-center justify-between gap-3">
            <span className="flex flex-col">
              <span className="text-[13px] text-muted">Level 0{l.difficulty}</span>
              <span className="text-[15px] font-semibold">{l.name}</span>
            </span>
            <span className={`font-mono text-[13px] font-semibold ${published[i] >= 5 ? "text-blue" : "text-rose"}`}>
              {published[i]} published{published[i] < 5 ? ` · need ${5 - published[i]}` : ""}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setImporting(false); setEditing({ ...EMPTY, options: ["", "", "", ""] }); }} className="min-h-11 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer">
          + New question
        </button>
        <button type="button" onClick={() => { setEditing(null); setImporting((v) => !v); }} aria-expanded={importing} className="min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer">
          Import CSV
        </button>
      </div>

      {editing && <Editor key={editing.id ?? "new"} initial={editing} categories={categories} close={() => setEditing(null)} />}
      {importing && <Importer categories={categories} close={() => setImporting(false)} />}

      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search questions and answers" aria-label="Search questions" className={`${input} sm:max-w-[280px]`} />
        <div role="tablist" aria-label="Level" className="flex gap-1 overflow-x-auto">
          {(["All", "L1", "L2", "L3"] as const).map((l, i) => (
            <button key={l} role="tab" aria-selected={level === i} onClick={() => setLevel(i as 0 | 1 | 2 | 3)} className={`shrink-0 min-h-10 px-3.5 rounded-full text-[13px] font-semibold cursor-pointer ${level === i ? "bg-ink text-night" : "border border-line text-muted"}`}>
              {l}
            </button>
          ))}
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status" className={`${input} sm:w-auto`}>
          <option value="active">Published + drafts</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
          <option value="archived">Archived</option>
        </select>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className={`${input} sm:w-auto`}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <span className="text-[13px] text-muted">{shown.length} of {questions.length} questions</span>
      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line-3 p-8 text-center text-muted">No questions match.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((q) => (
            <Row
              key={q.id}
              q={q}
              stat={statOf.get(q.id)}
              category={q.category_id ? catName.get(q.category_id) : undefined}
              edit={() => {
                setImporting(false);
                setEditing({ ...q, category_id: q.category_id ?? "" });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ q, stat, category, edit }: { q: Question; stat?: QuestionStat; category?: string; edit: () => void }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState(false);
  const used = (stat?.times_used ?? 0) > 0 || (stat?.answers ?? 0) > 0;
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      setErr("");
      const r = await fn();
      if (!r.ok) setErr(r.message ?? "That didn't work.");
      setConfirm(false);
    });
  const btn = "min-h-10 px-3.5 rounded-xl border border-line text-[13px] font-semibold cursor-pointer hover:border-line-3 disabled:opacity-50";
  const img = publicImageUrl("content-images", q.image_path);
  return (
    <li className={`rounded-2xl border border-line p-4 flex flex-col gap-3 ${q.status === "archived" ? "bg-night opacity-70" : "bg-surface"}`} aria-busy={pending}>
      <div className="flex gap-3">
        {img && <Image src={img} alt={q.image_alt || ""} width={72} height={40} className="w-[72px] h-10 rounded-lg object-cover shrink-0" />}
        <div className="flex flex-col gap-1.5 min-w-0 flex-1">
          <span className="text-[15px] font-semibold">{q.text}</span>
          <span className="text-[13px] text-muted">
            ✓ {q.options[q.answer_index]} <span className="text-faint">· {q.options.filter((_, i) => i !== q.answer_index).join(" · ")}</span>
          </span>
          <span className="flex flex-wrap gap-1.5 items-center">
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-raised">L{q.difficulty} · {levelName(q.difficulty)}</span>
            {category && <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-raised text-muted">{category}</span>}
            <span className={`font-mono text-[11px] uppercase px-2 py-0.5 rounded-full ${STATUS_CLS[q.status]}`}>{q.status}</span>
            <span className="text-[12px] text-faint">
              Used {stat?.times_used ?? 0}× · {stat?.pct_correct === null || stat?.pct_correct === undefined ? "no answers yet" : `${stat.pct_correct}% correct`}
            </span>
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={edit}>Edit</button>
        {q.status === "draft" && <button type="button" className={btn} disabled={pending} onClick={() => run(() => setQuestionStatus(q.id, "published"))}>Publish</button>}
        {q.status === "published" && <button type="button" className={btn} disabled={pending} onClick={() => run(() => setQuestionStatus(q.id, "draft"))}>Unpublish</button>}
        {q.status !== "archived" ? (
          <button type="button" className={btn} disabled={pending} onClick={() => run(() => setQuestionStatus(q.id, "archived"))}>Archive</button>
        ) : (
          <button type="button" className={btn} disabled={pending} onClick={() => run(() => setQuestionStatus(q.id, "draft"))}>Restore</button>
        )}
        {!used &&
          (confirm ? (
            <span role="alertdialog" aria-label="Delete this question?" className="flex gap-2">
              <button type="button" className="min-h-10 px-3.5 rounded-xl bg-rose text-night text-[13px] font-semibold cursor-pointer" disabled={pending} onClick={() => run(() => deleteQuestion(q.id))}>Delete for good</button>
              <button type="button" className="min-h-10 px-3 text-[13px] text-muted cursor-pointer" onClick={() => setConfirm(false)}>Keep</button>
            </span>
          ) : (
            <button type="button" className={`${btn} text-rose`} onClick={() => setConfirm(true)}>Delete</button>
          ))}
      </div>
      {err && <p role="alert" className="text-[13px] text-rose">{err}</p>}
    </li>
  );
}

function Editor({ initial, categories, close }: { initial: QuestionInput; categories: Category[]; close: () => void }) {
  const [q, setQ] = useState<QuestionInput>(initial);
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (patch: Partial<QuestionInput>) => setQ((x) => ({ ...x, ...patch }));
  const save = (status: "draft" | "published") =>
    start(async () => {
      setMsg(null);
      const r = await saveQuestion({ ...q, status });
      if (!r.ok) return setMsg({ ok: false, text: r.message ?? "Couldn't save." });
      setMsg({ ok: true, text: r.message ?? "Saved." });
      if (!q.id) setQ({ ...EMPTY, options: ["", "", "", ""], difficulty: q.difficulty, category_id: q.category_id });
      else close();
    });
  const img = publicImageUrl("content-images", (q.image_path as string | null | undefined) ?? null);

  return (
    <section aria-label={q.id ? "Edit question" : "New question"} className="rounded-2xl border border-lavender/60 bg-surface p-4 sm:p-6 flex flex-col gap-5">
      <div className="flex justify-between items-center gap-3">
        <h2 className="text-[18px] font-semibold">{q.id ? "Edit question" : "New question"}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPreview((p) => !p)} aria-pressed={preview} className="min-h-10 px-4 rounded-full border border-line-3 text-[13px] font-semibold cursor-pointer">
            {preview ? "Edit" : "Preview"}
          </button>
          <button type="button" onClick={close} className="min-h-10 px-4 rounded-full text-[13px] text-muted cursor-pointer">Close</button>
        </div>
      </div>

      {preview ? (
        <div className="rounded-2xl bg-night border border-line p-4 sm:p-6 flex flex-col gap-4">
          <span className="eyebrow text-muted">AS MEMBERS SEE IT · AFTER ANSWERING</span>
          <span className="display text-[24px] sm:text-[30px] leading-[1.05]">{q.text || "Your question"}</span>
          {img && (
            <div className="relative w-full max-w-[460px] aspect-[16/9] rounded-xl overflow-hidden">
              <Image src={img} alt={q.image_alt ?? ""} fill sizes="460px" className="object-cover" />
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {q.options.map((o, i) => (
              <span key={i} className={`relative min-h-12 px-3 py-2 rounded-xl border-2 flex items-center gap-2 font-semibold ${i === q.answer_index ? "bg-ink text-night border-ink" : "border-line opacity-50"}`}>
                <span className="font-mono text-[12px]">{"ABCD"[i]}</span>
                {o || `Answer ${"ABCD"[i]}`}
                {i === q.answer_index && <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-md bg-blue text-night font-mono text-[10px]">✓ CORRECT</span>}
              </span>
            ))}
          </div>
          {q.explanation && <p className="text-[14px] text-muted">{q.explanation}</p>}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <fieldset className="flex flex-col gap-1.5">
              <legend className={`${label} mb-1.5`}>Difficulty</legend>
              <div role="radiogroup" aria-label="Difficulty" className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-line bg-night">
                {TRIVIA_LEVELS.map((l) => (
                  <button key={l.difficulty} type="button" role="radio" aria-checked={q.difficulty === l.difficulty} onClick={() => set({ difficulty: l.difficulty })} className={`min-h-10 rounded-lg text-[12px] font-semibold cursor-pointer ${q.difficulty === l.difficulty ? "bg-ink text-night" : "text-muted"}`}>
                    {l.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="qe-cat" className={label}>Category</label>
              <select id="qe-cat" value={(q.category_id as string) ?? ""} onChange={(e) => set({ category_id: e.target.value })} className={input}>
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="qe-text" className={label}>Question</label>
            <textarea id="qe-text" rows={2} maxLength={160} value={q.text} onChange={(e) => set({ text: e.target.value })} className={`${input} py-2.5`} />
            <span className="text-[12px] text-faint self-end">{q.text.length} / 160</span>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className={`${label} mb-1.5`}>Answers · tap the circle to mark the correct one</legend>
            {q.options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={q.answer_index === i}
                  aria-label={`Mark answer ${"ABCD"[i]} as correct`}
                  onClick={() => set({ answer_index: i })}
                  className={`w-11 h-11 shrink-0 rounded-full border-2 flex items-center justify-center font-mono text-[13px] font-semibold cursor-pointer ${q.answer_index === i ? "bg-blue border-blue text-night" : "border-line-3 text-muted"}`}
                >
                  {q.answer_index === i ? "✓" : "ABCD"[i]}
                </button>
                <input
                  aria-label={`Answer ${"ABCD"[i]}`}
                  value={o}
                  maxLength={80}
                  onChange={(e) => set({ options: q.options.map((x, k) => (k === i ? e.target.value : x)) })}
                  className={input}
                />
              </div>
            ))}
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="qe-exp" className={label}>Explanation <span className="font-normal text-faint">· shown after answering</span></label>
            <textarea id="qe-exp" rows={2} maxLength={240} value={q.explanation ?? ""} onChange={(e) => set({ explanation: e.target.value })} className={`${input} py-2.5`} />
          </div>
          <ContentImageField
            folder="questions"
            label="Image"
            compact
            initialPath={(q.image_path as string | null) ?? null}
            initialAlt={q.image_alt ?? ""}
            onChange={(p, a) => set({ image_path: p, image_alt: a })}
          />
        </>
      )}

      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-[14px] ${msg.ok ? "text-blue" : "text-rose"}`}>{msg.text}</p>}
      <div className="flex flex-wrap gap-2 pt-3 border-t border-line">
        <button type="button" disabled={pending} onClick={() => save("published")} className="min-h-11 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer disabled:opacity-60">
          {pending ? "Saving…" : q.id ? "Save and publish" : "Add and publish"}
        </button>
        <button type="button" disabled={pending} onClick={() => save("draft")} className="min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer disabled:opacity-60">
          Save as draft
        </button>
      </div>
    </section>
  );
}

/** Minimal CSV parser (quotes, commas and newlines inside quotes). */
function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

function Importer({ categories, close }: { categories: Category[]; close: () => void }) {
  const [text, setText] = useState("");
  const [publish, setPublish] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const parsed = useMemo(() => {
    const catByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
    const rows = parseCsv(text);
    if (rows.length && /question/i.test(rows[0][0] ?? "")) rows.shift();
    const out: { text: string; options: string[]; answer_index: number; explanation: string; difficulty: number; category_id: string | null }[] = [];
    const errors: string[] = [];
    rows.forEach((r, i) => {
      const [qText, a, b, c, d, correct, explanation = "", difficulty = "1", category = ""] = r.map((x) => x.trim());
      const idx = "ABCD".indexOf((correct ?? "").toUpperCase());
      const diff = Number(difficulty);
      if (!qText || !a || !b || !c || !d) return errors.push(`Row ${i + 1}: needs a question and 4 answers`);
      if (idx < 0) return errors.push(`Row ${i + 1}: correct answer must be A, B, C or D`);
      if (![1, 2, 3].includes(diff)) return errors.push(`Row ${i + 1}: difficulty must be 1, 2 or 3`);
      const catId = category ? catByName.get(category.toLowerCase()) ?? null : null;
      if (category && !catId) return errors.push(`Row ${i + 1}: unknown category “${category}”`);
      out.push({ text: qText, options: [a, b, c, d], answer_index: idx, explanation, difficulty: diff, category_id: catId });
    });
    return { out, errors };
  }, [text, categories]);

  const run = () =>
    start(async () => {
      setMsg(null);
      const r = await importQuestions(parsed.out, publish);
      setMsg({ ok: r.ok, text: r.message ?? (r.ok ? "Imported." : "Import failed.") });
      if (r.ok) setText("");
    });

  return (
    <section aria-label="Import CSV" className="rounded-2xl border border-lavender/60 bg-surface p-4 sm:p-6 flex flex-col gap-4">
      <div className="flex justify-between items-center gap-3">
        <h2 className="text-[18px] font-semibold">Import questions from CSV</h2>
        <button type="button" onClick={close} className="min-h-10 px-4 rounded-full text-[13px] text-muted cursor-pointer">Close</button>
      </div>
      <p className="text-[14px] text-muted">
        Columns: <code className="text-ink">question, A, B, C, D, correct (A–D), explanation, difficulty (1–3), category</code>. A header row is
        optional. Paste from a spreadsheet or pick a .csv file.
      </p>
      <input
        type="file"
        accept=".csv,text/csv"
        aria-label="CSV file"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) setText(await f.text());
        }}
        className="text-[14px] text-muted file:mr-3 file:min-h-10 file:px-4 file:rounded-full file:border-0 file:bg-raised file:text-ink file:font-semibold"
      />
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} aria-label="CSV text" placeholder={'What does "Borahae" mean?,I purple you,See you tomorrow,Let’s dance,Thank you,A,Coined by V in 2016,1,Fandom lore'} className={`${input} py-2.5 font-mono text-[13px]`} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-[14px]">
          <strong className="text-blue">{parsed.out.length}</strong> ready
          {parsed.errors.length > 0 && <span className="text-rose"> · {parsed.errors.length} with problems</span>}
        </span>
        <label className="flex items-center gap-2 text-[14px] cursor-pointer">
          <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="w-5 h-5 accent-[#B69AFF]" />
          Publish straight away
        </label>
      </div>
      {parsed.errors.length > 0 && (
        <ul className="text-[13px] text-rose flex flex-col gap-0.5 max-h-32 overflow-y-auto">
          {parsed.errors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-[14px] ${msg.ok ? "text-blue" : "text-rose"}`}>{msg.text}</p>}
      <button type="button" disabled={pending || parsed.out.length === 0 || parsed.errors.length > 0} onClick={run} className="self-start min-h-11 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer disabled:opacity-40">
        {pending ? "Importing…" : `Import ${parsed.out.length} questions`}
      </button>
    </section>
  );
}
