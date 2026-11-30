"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { ContentImageField, uploadImage } from "@/components/image-picker";
import { publicImageUrl } from "@/lib/images";
import {
  DURATIONS,
  firstRoundPairs,
  fieldSize,
  formatWat,
  initials,
  isoToWat,
  roundName,
  tileColour,
  watToIso,
} from "@/lib/song-wars";
import { publishTournament, saveTournamentDraft, type TournamentDraft } from "./actions";

type Song = TournamentDraft["songs"][number];
type Category = { id: string; name: string; description: string };

const input = "w-full min-h-11 px-3 rounded-xl bg-night border border-line text-ink text-[15px] focus:border-lavender";
const label = "text-[13px] font-semibold text-muted";
const STEPS = ["Details", "Songs", "Rounds & schedule", "Preview & publish"] as const;

export function TournamentBuilder({ initial, categories, isNew }: { initial: TournamentDraft; categories: Category[]; isNew: boolean }) {
  const router = useRouter();
  const [d, setD] = useState<TournamentDraft>(initial);
  const [{ date, time }, setWhen] = useState(() => isoToWat(initial.starts_at));
  const [step, setStep] = useState(0);
  const [dirty, setDirty] = useState(isNew);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [startNow, setStartNow] = useState(false);
  const [pending, start] = useTransition();

  const update = (patch: Partial<TournamentDraft>) => {
    setD((x) => ({ ...x, ...patch }));
    setDirty(true);
  };
  const setSongs = (fn: (s: Song[]) => Song[]) => update({ songs: fn(d.songs) });

  const size = 2 ** d.rounds;
  const startsAt = watToIso(date, time);
  // Compared at render using the time the builder was opened; the database re-checks on publish.
  const [openedAt] = useState(() => Date.now());
  const startInPast = Boolean(startsAt && new Date(startsAt).getTime() <= openedAt);
  const payload = (): TournamentDraft => ({ ...d, starts_at: startsAt });
  const missingArt = d.songs.slice(0, size).filter((s) => !s.artwork_path).length;
  const checks = [
    { ok: d.title.trim().length > 0 ? "ok" : "no", label: d.title.trim() ? "Title set" : "Title missing", note: d.title.trim() || "Add a title in Details" },
    {
      ok: d.songs.length >= size ? "ok" : "no",
      label: d.songs.length >= size ? "Bracket filled" : "Bracket not full",
      note: d.songs.length >= size ? `${size} songs seeded` : `Add ${size - d.songs.length} more songs or use fewer rounds`,
    },
    {
      ok: missingArt === 0 ? "ok" : "warn",
      label: missingArt === 0 ? "Artwork complete" : `${missingArt} songs without artwork`,
      note: missingArt === 0 ? "Every bracket song has artwork" : "Optional: initials tiles are used instead",
    },
    {
      ok: startNow || (startsAt && !startInPast) ? "ok" : "no",
      label: startNow ? "Schedule set" : !startsAt ? "No start date" : startInPast ? "Start time has passed" : "Schedule set",
      note: startNow
        ? "Voting starts when you publish"
        : !startsAt
          ? "Pick a start date and time"
          : startInPast
            ? "Pick a later start, or choose “Start voting now”"
            : `Starts ${formatWat(startsAt)} WAT`,
    },
  ] as const;
  const canPublish = checks.every((c) => c.ok !== "no");

  const save = (then?: (id: string) => void) =>
    start(async () => {
      setMsg(null);
      const r = await saveTournamentDraft(payload());
      if (!r.ok) {
        setMsg({ ok: false, text: r.message ?? "Couldn't save." });
        return;
      }
      setDirty(false);
      setMsg({ ok: true, text: "Draft saved" });
      // Swap /new for the draft's own URL without remounting (keeps the current step).
      if (isNew && window.location.pathname.endsWith("/new")) {
        window.history.replaceState(null, "", `/admin/song-wars/${r.id}`);
      }
      then?.(r.id!);
    });

  const publish = () =>
    save((id) =>
      start(async () => {
        const r = await publishTournament(id, startNow);
        if (!r.ok) {
          setMsg({ ok: false, text: r.message ?? "Couldn't publish." });
          return;
        }
        router.push(`/admin/song-wars/${id}/live`);
      }),
    );

  return (
    <div className="flex flex-col gap-6 max-w-[1200px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[13px] text-muted">
            <Link href="/admin/song-wars" className="no-underline hover:text-ink">Song Wars</Link> <span className="text-line-3">/</span>{" "}
            {isNew ? "New tournament" : "Edit draft"}
          </span>
          <h1 className="display text-[30px] sm:text-[40px] leading-none truncate">{isNew ? "Create a tournament" : d.title || "Untitled"}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span role="status" className={`text-[13px] ${msg && !msg.ok ? "text-rose" : "text-muted"}`}>
            {msg?.text ?? (dirty ? "Unsaved changes" : "All changes saved")}
          </span>
          <button type="button" onClick={() => save()} disabled={pending} className="min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer disabled:opacity-60">
            {pending ? "Saving…" : "Save draft"}
          </button>
        </div>
      </div>

      {/* Stepper: compact on phones */}
      <ol aria-label="Steps" className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
        {STEPS.map((name, i) => {
          const cur = i === step;
          const done = i < step;
          const hint = [
            d.category_id ? categories.find((c) => c.id === d.category_id)?.name : "Title, category",
            `${Math.min(d.songs.length, size)} of ${size} added`,
            `${d.rounds} rounds · ${d.round_hours}h`,
            "Matchups",
          ][i];
          return (
            <li key={name} className="shrink-0">
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={cur ? "step" : undefined}
                className={`flex items-center gap-3 min-h-14 pl-2 pr-4 rounded-2xl border text-left cursor-pointer ${cur ? "border-lavender bg-surface" : "border-line"}`}
              >
                <span className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-[13px] font-semibold ${cur ? "bg-lavender text-night" : done ? "bg-raised" : "border border-line-3"}`}>
                  {done ? "✓" : i + 1}
                </span>
                <span className="flex flex-col">
                  <span className="text-[14px] font-semibold">{name}</span>
                  <span className="text-[12px] text-muted max-w-[18ch] truncate">{hint}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <section aria-label={STEPS[step]} className="flex-1 min-w-0 w-full rounded-2xl border border-line bg-surface p-4 sm:p-6 flex flex-col gap-6">
          {step === 0 && <DetailsStep d={d} update={update} categories={categories} />}
          {step === 1 && <SongsStep songs={d.songs} size={size} setSongs={setSongs} />}
          {step === 2 && (
            <ScheduleStep d={d} update={update} date={date} time={time} setWhen={(w) => { setWhen(w); setDirty(true); }} startsAt={startsAt} />
          )}
          {step === 3 && (
            <PreviewStep d={d} update={update} size={size} startNow={startNow} setStartNow={setStartNow} canPublish={canPublish} pending={pending} publish={publish} />
          )}
          <div className="flex justify-between gap-3 pt-4 border-t border-line">
            <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer disabled:opacity-30">
              Back
            </button>
            {step < 3 && (
              <button type="button" onClick={() => setStep((s) => s + 1)} className="min-h-11 px-5 rounded-full bg-ink text-night font-semibold cursor-pointer">
                {["Continue to songs", "Continue to schedule", "Preview matchups"][step]}
              </button>
            )}
          </div>
        </section>

        <aside aria-label="Tournament summary" className="w-full lg:w-[320px] shrink-0 lg:sticky lg:top-24 flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-surface p-5 flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <span className="text-[13px] font-semibold text-muted">Summary</span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-raised text-muted">DRAFT</span>
            </div>
            <span className="text-[18px] font-semibold">{d.title.trim() || "Untitled tournament"}</span>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
              <dt className="text-muted">Category</dt>
              <dd>{categories.find((c) => c.id === d.category_id)?.name ?? "—"}</dd>
              <dt className="text-muted">Bracket</dt>
              <dd>{size} songs · {d.rounds} rounds</dd>
              <dt className="text-muted">Per round</dt>
              <dd>{d.round_hours} hours</dd>
              <dt className="text-muted">Starts</dt>
              <dd>{startNow ? "When published" : startsAt ? formatWat(startsAt) : "—"}</dd>
              <dt className="text-muted">Live %</dt>
              <dd>{d.show_live_pct ? "Visible to members" : "Sealed until round ends"}</dd>
            </dl>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5 flex flex-col gap-3">
            <span className="text-[13px] font-semibold text-muted">Ready to publish?</span>
            {checks.map((c) => (
              <div key={c.label} className="flex gap-3 items-start">
                <span aria-hidden className={`w-6 h-6 rounded-full flex items-center justify-center text-[13px] shrink-0 ${c.ok === "ok" ? "bg-ok-bg text-blue" : c.ok === "warn" ? "bg-warn-bg text-lavender" : "bg-err-bg text-rose"}`}>
                  {c.ok === "ok" ? "✓" : c.ok === "warn" ? "!" : "✕"}
                </span>
                <span className="flex flex-col">
                  <span className="text-[14px] font-semibold">{c.label}</span>
                  <span className="text-[13px] text-muted">{c.note}</span>
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

function DetailsStep({ d, update, categories }: { d: TournamentDraft; update: (p: Partial<TournamentDraft>) => void; categories: Category[] }) {
  return (
    <>
      <div>
        <h2 className="text-[20px] font-semibold">Tournament details</h2>
        <p className="text-[14px] text-muted">What members see on the Song Wars page.</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="tb-title" className={label}>Title</label>
        <input id="tb-title" value={d.title} maxLength={60} onChange={(e) => update({ title: e.target.value })} placeholder="e.g. Song Wars: Season 2" className={input} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="tb-desc" className={label}>Description</label>
        <textarea id="tb-desc" rows={3} value={d.description} maxLength={240} onChange={(e) => update({ description: e.target.value })} className={`${input} py-2.5`} />
        <span className="text-[12px] text-faint self-end">{d.description.length} / 240</span>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className={`${label} mb-2`}>Category</legend>
        <div role="radiogroup" aria-label="Category" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[{ id: "", name: "No category", description: "Leave it uncategorised" }, ...categories].map((c) => {
            const on = (d.category_id ?? "") === c.id;
            return (
              <button
                key={c.id || "none"}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => update({ category_id: c.id || null })}
                className={`flex flex-col items-start gap-0.5 p-3 rounded-xl border text-left cursor-pointer ${on ? "border-lavender bg-raised" : "border-line bg-night"}`}
              >
                <span className="text-[15px] font-semibold">{c.name}</span>
                <span className="text-[13px] text-muted">{c.description}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <ContentImageField
        folder="tournaments"
        label="Cover image"
        initialPath={d.cover_image_path}
        initialAlt={d.cover_image_alt}
        pathName="cover_image_path"
        altName="cover_image_alt"
        compact
        onChange={(p, a) => update({ cover_image_path: p, cover_image_alt: a })}
      />
      <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-line bg-night">
        <div className="flex flex-col">
          <span id="tb-live-label" className="text-[15px] font-semibold">Show live percentages to members</span>
          <span className="text-[13px] text-muted">Off keeps scores sealed until each round closes. Admins always see live numbers.</span>
        </div>
        <Switch on={d.show_live_pct} labelledBy="tb-live-label" onToggle={() => update({ show_live_pct: !d.show_live_pct })} />
      </div>
    </>
  );
}

export function Switch({ on, onToggle, labelledBy, disabled }: { on: boolean; onToggle: () => void; labelledBy: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      onClick={onToggle}
      disabled={disabled}
      className={`shrink-0 w-14 h-8 rounded-full p-1 flex cursor-pointer transition-colors disabled:opacity-50 ${on ? "bg-lavender justify-end" : "bg-line-2 justify-start"}`}
    >
      <span className="w-6 h-6 rounded-full bg-ink" />
    </button>
  );
}

function SongTile({ song, index, size = 44 }: { song: Pick<Song, "title" | "artwork_path" | "artwork_alt">; index: number; size?: number }) {
  const url = publicImageUrl("content-images", song.artwork_path);
  if (url) return <Image src={url} alt={song.artwork_alt || `${song.title} artwork`} width={size} height={size} className="rounded-lg object-cover shrink-0" style={{ width: size, height: size }} />;
  return (
    <span className="rounded-lg flex items-center justify-center font-mono text-[12px] font-semibold border border-line-2 shrink-0" style={{ width: size, height: size, background: tileColour(index) }} aria-hidden>
      {initials(song.title)}
    </span>
  );
}

function SongsStep({ songs, size, setSongs }: { songs: Song[]; size: number; setSongs: (fn: (s: Song[]) => Song[]) => void }) {
  const [nt, setNt] = useState("");
  const [na, setNa] = useState("BTS");
  const [nal, setNal] = useState("");
  const [ny, setNy] = useState("");
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const fileFor = useRef<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const add = () => {
    const t = nt.trim();
    if (!t) return setErr("Add a song title first.");
    if (songs.some((s) => s.title.toLowerCase() === t.toLowerCase())) return setErr(`${t} is already in the list.`);
    const year = ny ? Number(ny) : null;
    if (year !== null && (year < 1990 || year > 2100)) return setErr("Year looks off.");
    setSongs((s) => [...s, { id: crypto.randomUUID(), title: t, artist: na.trim() || "BTS", album: nal.trim(), year, artwork_path: null, artwork_alt: "" }]);
    setNt("");
    setNal("");
    setNy("");
    setErr("");
  };
  const move = (i: number, dir: -1 | 1) =>
    setSongs((s) => {
      const j = i + dir;
      if (j < 0 || j >= s.length) return s;
      const n = s.slice();
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const pickArt = async (f: File | undefined) => {
    const id = fileFor.current;
    if (!f || !id) return;
    setBusyId(id);
    setErr("");
    try {
      const path = await uploadImage(f, { bucket: "content-images", folder: "songs", kind: "avatar" });
      setSongs((s) => s.map((x) => (x.id === id ? { ...x, artwork_path: path, artwork_alt: `${x.title} artwork` } : x)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyId(null);
      if (file.current) file.current.value = "";
    }
  };

  const countText =
    songs.length >= size
      ? songs.length > size
        ? `${size} in bracket · ${songs.length - size} on the bench`
        : `Bracket full · ${size} of ${size}`
      : `${songs.length} of ${size} · add ${size - songs.length} more`;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[20px] font-semibold">Songs</h2>
          <p className="text-[14px] text-muted">List order is the seed order. The top {size} songs enter the bracket.</p>
        </div>
        <span className={`font-mono text-[12px] font-semibold ${songs.length >= size ? "text-blue" : "text-rose"}`}>{countText}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-[2fr_1fr_1.5fr_0.8fr_auto] gap-3 items-end p-3 rounded-xl border border-line bg-night">
        <div className="col-span-2 sm:col-span-1 flex flex-col gap-1">
          <label htmlFor="tb-st" className={label}>Song title</label>
          <input id="tb-st" value={nt} onChange={(e) => { setNt(e.target.value); setErr(""); }} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} placeholder="e.g. Euphoria" maxLength={80} className={input} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="tb-sa" className={label}>Artist</label>
          <input id="tb-sa" value={na} onChange={(e) => setNa(e.target.value)} maxLength={60} className={input} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="tb-sal" className={label}>Album</label>
          <input id="tb-sal" value={nal} onChange={(e) => setNal(e.target.value)} placeholder="Optional" maxLength={80} className={input} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="tb-sy" className={label}>Year</label>
          <input id="tb-sy" value={ny} onChange={(e) => setNy(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="2017" className={input} />
        </div>
        <button type="button" onClick={add} className="col-span-2 sm:col-span-1 min-h-11 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer">
          Add song
        </button>
      </div>
      {err && <p role="alert" className="text-[14px] text-rose -mt-3">{err}</p>}

      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" tabIndex={-1} aria-label="Song artwork file" onChange={(e) => pickArt(e.target.files?.[0])} />

      {songs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-3 p-8 text-center text-muted">No songs yet. Add the first one above.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {songs.map((s, i) => (
            <li key={s.id} className={`flex items-center gap-3 p-2.5 rounded-xl border border-line ${i < size ? "bg-night" : "bg-night/40 opacity-60"}`}>
              <span className="w-12 text-center font-mono text-[12px] text-muted shrink-0">{i < size ? `#${i + 1}` : "BENCH"}</span>
              <button
                type="button"
                onClick={() => { fileFor.current = s.id; file.current?.click(); }}
                aria-label={s.artwork_path ? `Replace artwork for ${s.title}` : `Upload artwork for ${s.title}`}
                className="relative shrink-0 cursor-pointer rounded-lg"
              >
                <SongTile song={s} index={i} />
                {busyId === s.id && <span className="absolute inset-0 rounded-lg bg-night/70 flex items-center justify-center text-[10px]">…</span>}
                {!s.artwork_path && busyId !== s.id && <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-rose text-night text-[13px] leading-5 font-bold" aria-hidden>+</span>}
              </button>
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="text-[15px] font-semibold truncate">{s.title}</span>
                <span className="text-[13px] text-muted truncate">
                  {s.artist}
                  {s.album ? ` · ${s.album}` : ""}
                  {s.year ? ` · ${s.year}` : ""}
                </span>
              </span>
              <span className="flex gap-1 shrink-0">
                <IconBtn label={`Move ${s.title} up`} onClick={() => move(i, -1)} disabled={i === 0} d="M6 15l6-6 6 6" />
                <IconBtn label={`Move ${s.title} down`} onClick={() => move(i, 1)} disabled={i === songs.length - 1} d="M6 9l6 6 6-6" />
                <IconBtn label={`Remove ${s.title}`} onClick={() => setSongs((x) => x.filter((y) => y.id !== s.id))} d="M7 7l10 10M17 7L7 17" danger />
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function IconBtn({ label: l, onClick, disabled, d, danger }: { label: string; onClick: () => void; disabled?: boolean; d: string; danger?: boolean }) {
  return (
    <button type="button" aria-label={l} onClick={onClick} disabled={disabled} className={`w-10 h-10 rounded-lg border border-line flex items-center justify-center cursor-pointer disabled:opacity-25 ${danger ? "text-rose" : ""}`}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d={d} />
      </svg>
    </button>
  );
}

function ScheduleStep({
  d,
  update,
  date,
  time,
  setWhen,
  startsAt,
}: {
  d: TournamentDraft;
  update: (p: Partial<TournamentDraft>) => void;
  date: string;
  time: string;
  setWhen: (w: { date: string; time: string }) => void;
  startsAt: string | null;
}) {
  const size = 2 ** d.rounds;
  const start = startsAt ? new Date(startsAt).getTime() : null;
  const h = d.round_hours * 3600_000;
  return (
    <>
      <div>
        <h2 className="text-[20px] font-semibold">Rounds and schedule</h2>
        <p className="text-[14px] text-muted">Single elimination. Each round halves the field.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <span id="tb-rounds" className={label}>Number of rounds</span>
          <div role="group" aria-labelledby="tb-rounds" className="flex items-center gap-3">
            <button type="button" aria-label="Fewer rounds" disabled={d.rounds <= 3} onClick={() => update({ rounds: d.rounds - 1 })} className="w-11 h-11 rounded-full border border-line-3 text-[20px] cursor-pointer disabled:opacity-30">−</button>
            <span className="flex flex-col items-center min-w-[110px]">
              <span className="display text-[32px] leading-none">{d.rounds}</span>
              <span className="text-[13px] text-muted">{size}-song bracket</span>
            </span>
            <button type="button" aria-label="More rounds" disabled={d.rounds >= 6} onClick={() => update({ rounds: d.rounds + 1 })} className="w-11 h-11 rounded-full border border-line-3 text-[20px] cursor-pointer disabled:opacity-30">+</button>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span id="tb-dur" className={label}>Voting time per round</span>
          <div role="radiogroup" aria-labelledby="tb-dur" className="grid grid-cols-4 gap-1 p-1 rounded-xl border border-line bg-night">
            {DURATIONS.map((x) => (
              <button key={x.hours} type="button" role="radio" aria-checked={d.round_hours === x.hours} onClick={() => update({ round_hours: x.hours })} className={`min-h-10 rounded-lg text-[13px] font-semibold cursor-pointer ${d.round_hours === x.hours ? "bg-ink text-night" : "text-muted"}`}>
                {x.label.replace(" hours", "h")}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tb-sd" className={label}>Start date</label>
          <input id="tb-sd" type="date" value={date} onChange={(e) => setWhen({ date: e.target.value, time })} className={input} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tb-stt" className={label}>Start time (WAT)</label>
          <input id="tb-stt" type="time" value={time} onChange={(e) => setWhen({ date, time: e.target.value })} className={input} />
        </div>
        <div className="col-span-2 sm:col-span-1 flex flex-col gap-1.5">
          <span className={label}>Ends</span>
          <span className="min-h-11 flex items-center text-[15px]">{start ? formatWat(start + d.rounds * h) : "—"}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className={label}>Round timeline</span>
        {Array.from({ length: d.rounds }, (_, r) => {
          const field = fieldSize(size, r + 1);
          return (
            <div key={r} className="grid grid-cols-[1fr_auto] sm:grid-cols-[150px_1fr_auto] gap-x-3 gap-y-0.5 p-3 rounded-xl border border-line bg-night text-[14px]">
              <span className="font-semibold">{roundName(field)}</span>
              <span className="text-muted sm:order-none order-last col-span-2 sm:col-span-1">{start ? `${formatWat(start + r * h)} → ${formatWat(start + (r + 1) * h)}` : "Pick a start date"}</span>
              <span className="text-muted text-right">{field / 2} {field / 2 === 1 ? "match" : "matches"}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function PreviewStep({
  d,
  update,
  size,
  startNow,
  setStartNow,
  canPublish,
  pending,
  publish,
}: {
  d: TournamentDraft;
  update: (p: Partial<TournamentDraft>) => void;
  size: number;
  startNow: boolean;
  setStartNow: (v: boolean) => void;
  canPublish: boolean;
  pending: boolean;
  publish: () => void;
}) {
  const seeded = useMemo(() => d.songs.map((s, i) => ({ ...s, seed: i + 1, idx: i })), [d.songs]);
  const pairs = firstRoundPairs(seeded, size, d.seeding, d.shuffle_seed);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-semibold">Preview matchups</h2>
          <p className="text-[14px] text-muted">{roundName(size)} as members will see it.</p>
        </div>
        <div className="flex items-center gap-2">
          <div role="radiogroup" aria-label="Seeding" className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-line bg-night">
            {(["list", "random"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={d.seeding === m} onClick={() => update({ seeding: m })} className={`min-h-10 px-3 rounded-lg text-[13px] font-semibold cursor-pointer ${d.seeding === m ? "bg-ink text-night" : "text-muted"}`}>
                {m === "list" ? "By list order" : "Random draw"}
              </button>
            ))}
          </div>
          {d.seeding === "random" && (
            <button type="button" onClick={() => update({ shuffle_seed: d.shuffle_seed + 1 })} className="min-h-11 px-4 rounded-full border border-line-3 text-[14px] font-semibold cursor-pointer">
              Shuffle again
            </button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
        {pairs.map((p, k) => (
          <div key={k} className="p-3 rounded-xl border border-line bg-night flex flex-col gap-2">
            <span className="font-mono text-[11px] text-faint">MATCH {k + 1}</span>
            {p.map((s, j) =>
              s ? (
                <span key={j} className="flex items-center gap-2">
                  <SongTile song={s} index={s.idx} size={32} />
                  <span className="flex-1 min-w-0 truncate text-[14px] font-semibold">{s.title}</span>
                  <span className="font-mono text-[12px] text-muted">#{s.seed}</span>
                </span>
              ) : (
                <span key={j} className="flex items-center gap-2 text-faint text-[14px]">
                  <span className="w-8 h-8 rounded-lg border border-dashed border-line-3" />
                  Empty slot
                </span>
              ),
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-line bg-night">
        <div role="radiogroup" aria-label="When to start" className="flex flex-col sm:flex-row gap-2">
          {[
            { v: false, l: "Schedule for start date" },
            { v: true, l: "Start voting now" },
          ].map((o) => (
            <button key={o.l} type="button" role="radio" aria-checked={startNow === o.v} onClick={() => setStartNow(o.v)} className={`flex items-center gap-2 min-h-11 px-3 rounded-xl border text-[14px] font-semibold cursor-pointer ${startNow === o.v ? "border-lavender bg-raised" : "border-line"}`}>
              <span className={`w-4 h-4 rounded-full border-2 ${startNow === o.v ? "border-lavender bg-lavender" : "border-line-3"}`} aria-hidden />
              {o.l}
            </button>
          ))}
        </div>
        <button type="button" onClick={publish} disabled={!canPublish || pending} className="min-h-12 px-6 rounded-full bg-lavender text-night font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
          {pending ? "Publishing…" : startNow ? "Publish and start voting" : "Publish tournament"}
        </button>
      </div>
    </>
  );
}
