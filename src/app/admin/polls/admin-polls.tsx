"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { ContentImageField, uploadImage } from "@/components/image-picker";
import { planetBySlug } from "@/lib/constants";
import { publicImageUrl } from "@/lib/images";
import type { AdminPoll } from "@/lib/polls";
import { formatWat, isoToWat, watToIso } from "@/lib/song-wars";
import { pollAction, savePoll, type PollAction, type PollInput } from "./actions";

type Category = { id: string; name: string };
type Opt = { label: string; sub: string; image_path: string | null };

const input = "w-full min-h-11 px-3 rounded-xl bg-night border border-line text-ink text-[15px] focus:border-lavender";
const label = "text-[13px] font-semibold text-muted";
const STATUS: Record<string, { text: string; cls: string }> = {
  draft: { text: "Draft", cls: "bg-raised text-muted" },
  scheduled: { text: "Scheduled", cls: "bg-warn-bg text-lavender" },
  live: { text: "Voting open · sealed", cls: "bg-ok-bg text-blue" },
  paused: { text: "Paused", cls: "bg-warn-bg text-lavender" },
  closed: { text: "Voting closed · sealed", cls: "bg-err-bg text-rose" },
  archived: { text: "Archived", cls: "bg-night text-faint border border-line" },
};

export function AdminPolls({ polls, categories }: { polls: AdminPoll[]; categories: Category[] }) {
  const [activeId, setActiveId] = useState<string | null>(polls[0]?.id ?? null);
  const [editing, setEditing] = useState<AdminPoll | null>(null);
  const [formKey, setFormKey] = useState(0);
  const active = polls.find((p) => p.id === activeId) ?? polls[0] ?? null;

  return (
    <div className="flex flex-col xl:flex-row gap-6 items-start">
      <div className="w-full xl:w-[420px] shrink-0">
        <PollForm
          key={`${editing?.id ?? "new"}-${formKey}`}
          poll={editing}
          categories={categories}
          done={(id) => {
            setEditing(null);
            setFormKey((k) => k + 1);
            if (id) setActiveId(id);
          }}
        />
      </div>
      <section aria-label="Sealed results" className="flex-1 min-w-0 w-full flex flex-col gap-4">
        {polls.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-3 p-10 text-center text-muted">No polls yet. Raise the first topic.</p>
        ) : (
          <>
            <div role="tablist" aria-label="Topics" className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              {polls.map((p) => (
                <button
                  key={p.id}
                  role="tab"
                  aria-selected={p.id === active?.id}
                  onClick={() => setActiveId(p.id)}
                  className={`shrink-0 max-w-[220px] text-left rounded-xl px-3 py-2 cursor-pointer border ${p.id === active?.id ? "border-lavender bg-raised" : "border-line bg-surface"}`}
                >
                  <span className="block text-[13px] font-semibold truncate">{p.title}</span>
                  <span className="block font-mono text-[10px] text-muted uppercase">{p.status} · {p.total} {p.total === 1 ? "vote" : "votes"}</span>
                </button>
              ))}
            </div>
            {active && <Results key={active.id} poll={active} edit={() => { setEditing(active); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
          </>
        )}
      </section>
    </div>
  );
}

function defaultClose() {
  const d = new Date(Date.now() + 3 * 86_400_000);
  return isoToWat(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 17, 0)).toISOString());
}

function PollForm({ poll, categories, done }: { poll: AdminPoll | null; categories: Category[]; done: (id?: string) => void }) {
  const [title, setTitle] = useState(poll?.title ?? "");
  const [description, setDescription] = useState(poll?.description ?? "");
  const [categoryId, setCategoryId] = useState(poll?.category_id ?? "");
  const [cover, setCover] = useState<{ path: string | null; alt: string }>({ path: poll?.cover_image_path ?? null, alt: poll?.cover_image_alt ?? "" });
  const [options, setOptions] = useState<Opt[]>(
    poll ? poll.options.map((o) => ({ label: o.label, sub: o.sub, image_path: o.image_path })) : [{ label: "", sub: "", image_path: null }, { label: "", sub: "", image_path: null }, { label: "", sub: "", image_path: null }, { label: "", sub: "", image_path: null }],
  );
  const [openLater, setOpenLater] = useState(Boolean(poll?.opens_at && new Date(poll.opens_at) > new Date(poll.created_at) && poll.status !== "live"));
  const [opens, setOpens] = useState(() => isoToWat(poll?.opens_at ?? null));
  const [closes, setCloses] = useState(() => (poll ? isoToWat(poll.closes_at) : defaultClose()));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const fileFor = useRef(0);
  // Options are editable only before the poll opens and before any vote (the database enforces this too).
  const locked = Boolean(poll && (poll.total > 0 || !(poll.status === "draft" || poll.status === "scheduled")));
  const canPublish = !poll || poll.status === "draft" || poll.status === "scheduled";

  const pickImage = async (f: File | undefined) => {
    const i = fileFor.current;
    if (!f) return;
    setUploading(i);
    try {
      const path = await uploadImage(f, { bucket: "content-images", folder: "polls", kind: "avatar" });
      setOptions((o) => o.map((x, k) => (k === i ? { ...x, image_path: path } : x)));
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Upload failed." });
    } finally {
      setUploading(null);
      if (file.current) file.current.value = "";
    }
  };

  const submit = (publish: boolean) =>
    start(async () => {
      setMsg(null);
      const filled = options.filter((o) => o.label.trim());
      const payload: PollInput = {
        id: poll?.id,
        title,
        description,
        category_id: categoryId,
        cover_image_path: cover.path,
        cover_image_alt: cover.alt,
        opens_at: openLater ? watToIso(opens.date, opens.time) : null,
        closes_at: watToIso(closes.date, closes.time) ?? "",
        options: filled,
      };
      const r = await savePoll(payload, publish && canPublish);
      setMsg({ ok: r.ok, text: r.message ?? (r.ok ? "Saved." : "Couldn't save.") });
      if (r.ok) setTimeout(() => done(r.id), 600);
    });

  return (
    <form onSubmit={(e) => e.preventDefault()} className="rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col gap-4" aria-label={poll ? "Edit topic" : "Raise a new topic"}>
      <div className="flex justify-between items-center gap-2">
        <h2 className="text-[18px] font-semibold">{poll ? "Edit topic" : "Raise a new topic"}</h2>
        {poll && <button type="button" onClick={() => done()} className="text-[13px] text-muted cursor-pointer">Cancel</button>}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ad-q" className={label}>Question</label>
        <input id="ad-q" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="What should ARMY decide?" className={input} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ad-d" className={label}>Short description</label>
        <textarea id="ad-d" rows={2} maxLength={240} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why it matters, what happens with the result" className={`${input} py-2.5`} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ad-cat" className={label}>Category <span className="font-normal text-faint">· optional</span></label>
        <select id="ad-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={input}>
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <ContentImageField folder="polls" label="Cover image" compact initialPath={cover.path} initialAlt={cover.alt} pathName="cover_image_path" altName="cover_image_alt" onChange={(p, a) => setCover({ path: p, alt: a })} />

      <fieldset className="flex flex-col gap-2" disabled={locked}>
        <legend className={`${label} mb-1.5`}>
          Answer options {locked && <span className="font-normal text-rose">· locked: {poll && poll.total > 0 ? "votes already cast" : "the poll is already open"}</span>}
        </legend>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" tabIndex={-1} aria-label="Option image file" onChange={(e) => pickImage(e.target.files?.[0])} />
        {options.map((o, i) => {
          const img = publicImageUrl("content-images", o.image_path);
          return (
            <div key={i} className="flex gap-2 items-start">
              <button
                type="button"
                onClick={() => { fileFor.current = i; file.current?.click(); }}
                aria-label={img ? `Replace image for option ${i + 1}` : `Add image for option ${i + 1}`}
                className="w-11 h-11 shrink-0 rounded-lg border border-dashed border-line-3 overflow-hidden flex items-center justify-center text-faint cursor-pointer"
              >
                {uploading === i ? "…" : img ? <Image src={img} alt="" width={44} height={44} className="w-11 h-11 object-cover" /> : "+"}
              </button>
              <div className="flex-1 grid grid-cols-1 gap-1">
                <input aria-label={`Option ${i + 1}`} value={o.label} maxLength={60} onChange={(e) => setOptions((x) => x.map((y, k) => (k === i ? { ...y, label: e.target.value } : y)))} placeholder={`Option ${i + 1}`} className={input} />
                <input aria-label={`Option ${i + 1} detail`} value={o.sub} maxLength={80} onChange={(e) => setOptions((x) => x.map((y, k) => (k === i ? { ...y, sub: e.target.value } : y)))} placeholder="Short detail (optional)" className={`${input} min-h-9 text-[13px]`} />
              </div>
              {options.length > 2 && (
                <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => setOptions((x) => x.filter((_, k) => k !== i))} className="w-9 h-11 text-rose cursor-pointer">✕</button>
              )}
            </div>
          );
        })}
        {options.length < 6 && (
          <button type="button" onClick={() => setOptions((x) => [...x, { label: "", sub: "", image_path: null }])} className="self-start min-h-10 px-4 rounded-full border border-dashed border-line-3 text-[13px] font-semibold cursor-pointer">
            + Add option
          </button>
        )}
      </fieldset>

      {(!poll || canPublish) && (
      <div className="flex flex-col gap-2">
        <span className={label}>Voting opens</span>
        <div role="radiogroup" aria-label="Voting opens" className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-line bg-night">
          {[false, true].map((later) => (
            <button key={String(later)} type="button" role="radio" aria-checked={openLater === later} onClick={() => setOpenLater(later)} className={`min-h-10 rounded-lg text-[13px] font-semibold cursor-pointer ${openLater === later ? "bg-ink text-night" : "text-muted"}`}>
              {later ? "At a set time" : "When published"}
            </button>
          ))}
        </div>
        {openLater && (
          <div className="grid grid-cols-2 gap-2">
            <input type="date" aria-label="Opens on" value={opens.date} onChange={(e) => setOpens({ ...opens, date: e.target.value })} className={input} />
            <input type="time" aria-label="Opens at (WAT)" value={opens.time} onChange={(e) => setOpens({ ...opens, time: e.target.value })} className={input} />
          </div>
        )}
        {poll?.status === "scheduled" && !openLater && (
          <span className="text-[12px] text-lavender">Saving without an opening time moves this poll back to draft.</span>
        )}
      </div>
      )}
      <div className="flex flex-col gap-2">
        <span className={label}>Voting closes (WAT)</span>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" aria-label="Closes on" value={closes.date} onChange={(e) => setCloses({ ...closes, date: e.target.value })} className={input} />
          <input type="time" aria-label="Closes at (WAT)" value={closes.time} onChange={(e) => setCloses({ ...closes, time: e.target.value })} className={input} />
        </div>
      </div>
      <p className="flex gap-2 items-start text-[13px] text-muted">
        <span aria-hidden>🔒</span> Results are sealed. Members only ever see “your vote counted”.
      </p>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-[14px] ${msg.ok ? "text-blue" : "text-rose"}`}>{msg.text}</p>}
      <div className="flex flex-wrap gap-2">
        {canPublish && (
          <button type="button" disabled={pending || uploading !== null} onClick={() => submit(true)} className="min-h-12 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer disabled:opacity-60">
            {pending ? "Saving…" : openLater ? "Schedule topic" : "Publish topic to members"}
          </button>
        )}
        <button type="button" disabled={pending || uploading !== null} onClick={() => submit(false)} className="min-h-12 px-5 rounded-full border border-line-3 font-semibold cursor-pointer disabled:opacity-60">
          {!poll || poll.status === "draft" ? "Save as draft" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

function Results({ poll, edit }: { poll: AdminPoll; edit: () => void }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [announce, setAnnounce] = useState(false);
  const max = Math.max(0, ...poll.options.map((o) => o.votes));
  const leader = poll.total ? poll.options.find((o) => o.votes === max) : null;
  const [winner, setWinner] = useState(poll.announced_option ?? leader?.id ?? poll.options[0]?.id ?? "");
  const s = STATUS[poll.status];
  const cover = publicImageUrl("content-images", poll.cover_image_path);

  const run = (a: PollAction, opt?: string) =>
    start(async () => {
      setErr("");
      const r = await pollAction(poll.id, a, opt);
      if (!r.ok) setErr(r.message ?? "That didn't work.");
      setAnnounce(false);
    });

  const exportCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [
      [esc("Poll"), esc(poll.title)].join(","),
      [esc("Status"), esc(poll.status)].join(","),
      "",
      ["Option", "Votes", "Percent"].map(esc).join(","),
      ...poll.options.map((o) => [esc(o.label), o.votes, poll.total ? Math.round((o.votes / poll.total) * 100) : 0].join(",")),
      [esc("Total"), poll.total, 100].join(","),
      "",
      ["Voter (nickname)", "Planet", "Voted at (WAT)"].map(esc).join(","),
      ...poll.voters.map((v) => [esc(v.nickname), esc(planetBySlug(v.planet).name), esc(formatWat(v.at))].join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${poll.title.replace(/[^A-Za-z0-9]+/g, "-").toLowerCase().slice(0, 40)}-results.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const btn = "min-h-10 px-4 rounded-full border border-line-3 text-[13px] font-semibold cursor-pointer disabled:opacity-50";

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6 flex flex-col gap-5" aria-busy={pending}>
      <div className="flex flex-col gap-3">
        <span className={`self-start px-2.5 py-1 rounded-full text-[12px] font-semibold ${s.cls}`}>{s.text}</span>
        <div className="flex gap-3">
          {cover && <Image src={cover} alt={poll.cover_image_alt} width={96} height={54} className="w-24 h-[54px] rounded-lg object-cover shrink-0" />}
          <h2 className="text-[20px] font-semibold leading-snug">{poll.title}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={edit}>Edit</button>
          {(poll.status === "draft" || poll.status === "scheduled") && poll.status === "draft" && (
            <button type="button" className={`${btn} bg-lavender text-night border-lavender`} disabled={pending} onClick={() => run("publish")}>Publish</button>
          )}
          {poll.status === "scheduled" && <button type="button" className={btn} disabled={pending} onClick={() => run("unpublish")}>Back to draft</button>}
          {poll.status === "live" && <button type="button" className={btn} disabled={pending} onClick={() => run("pause")}>Pause</button>}
          {poll.status === "paused" && <button type="button" className={btn} disabled={pending} onClick={() => run("resume")}>Resume</button>}
          {(poll.status === "live" || poll.status === "paused") && <button type="button" className={btn} disabled={pending} onClick={() => run("close")}>Close voting</button>}
          {poll.status === "closed" && <button type="button" className={btn} disabled={pending} onClick={() => run("reopen")}>Reopen voting</button>}
          {poll.status === "closed" && <button type="button" className={`${btn} bg-ink text-night border-ink`} disabled={pending} onClick={() => setAnnounce((v) => !v)}>Announce winner</button>}
          <button type="button" className={btn} onClick={exportCsv} disabled={poll.total === 0}>Export CSV</button>
          {poll.status !== "archived" && poll.status !== "live" && poll.status !== "paused" && poll.status !== "draft" && (
            <button type="button" className={btn} disabled={pending} onClick={() => run("archive")}>Archive</button>
          )}
          {poll.status === "archived" && <button type="button" className={btn} disabled={pending} onClick={() => run("restore")}>Restore</button>}
          {poll.status === "draft" && <button type="button" className={`${btn} text-rose`} disabled={pending} onClick={() => run("delete")}>Delete draft</button>}
        </div>
        {announce && (
          <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-night border border-line">
            <select aria-label="Winner" value={winner} onChange={(e) => setWinner(e.target.value)} className={input}>
              {poll.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} ({o.votes} {o.votes === 1 ? "vote" : "votes"})
                </option>
              ))}
            </select>
            <button type="button" className="min-h-11 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer shrink-0" disabled={pending} onClick={() => run("announce", winner)}>
              Announce to members
            </button>
          </div>
        )}
        {err && <p role="alert" className="text-[14px] text-rose">{err}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="rounded-xl bg-night border border-line p-3 flex flex-col"><span className="text-[12px] text-muted">Votes cast</span><span className="display text-[28px]">{poll.total.toLocaleString("en-US")}</span></div>
        <div className="rounded-xl bg-night border border-line p-3 flex flex-col"><span className="text-[12px] text-muted">Leading answer</span><span className="text-[16px] font-semibold mt-1">{leader?.label ?? "No votes yet"}</span></div>
        <div className="rounded-xl bg-night border border-line p-3 flex flex-col">
          <span className="text-[12px] text-muted">{poll.status === "scheduled" ? "Opens" : "Closes"}</span>
          <span className="text-[15px] font-semibold mt-1">{formatWat(poll.status === "scheduled" && poll.opens_at ? poll.opens_at : poll.closes_at)}</span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {poll.options.map((o) => {
          const pct = poll.total ? Math.round((o.votes / poll.total) * 100) : 0;
          const lead = poll.total > 0 && o.votes === max;
          const announced = poll.announced_option === o.id;
          return (
            <div key={o.id} className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-3 text-[14px]">
                <span className="font-semibold">
                  {o.label} {announced && <span className="font-mono text-[11px] text-lavender">· ANNOUNCED ✦</span>}
                </span>
                <span className="text-muted"><strong className="text-ink">{pct}%</strong> · {o.votes} {o.votes === 1 ? "vote" : "votes"}</span>
              </div>
              <div className="h-3 rounded-full bg-night overflow-hidden" aria-hidden>
                <div className="h-full rounded-full" style={{ width: `${poll.total ? Math.max(pct, 1) : 0}%`, background: lead ? "#B9A0F8" : "#4A4E6A" }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-[15px] font-semibold">Recent voters <span className="text-muted font-normal">· nicknames only</span></h3>
        {poll.voters.length === 0 ? (
          <p className="text-[14px] text-faint">No one has voted yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {poll.voters.slice(0, 20).map((v, i) => (
              <li key={i} className="flex justify-between gap-3 py-2 text-[14px]">
                <span className="font-semibold">{v.nickname}</span>
                <span className="text-muted">{planetBySlug(v.planet).name}</span>
                <span className="text-faint">{formatWat(v.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
