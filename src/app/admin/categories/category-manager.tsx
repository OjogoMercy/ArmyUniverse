"use client";

import { useActionState, useState, useTransition } from "react";
import Image from "next/image";
import { CATEGORY_KINDS, type CategoryKind } from "@/lib/constants";
import { publicImageUrl } from "@/lib/images";
import { ContentImageField } from "@/components/image-picker";
import {
  createCategory,
  deleteCategory,
  moveCategory,
  setCategoryArchived,
  updateCategory,
  type CategoryFormState,
} from "./actions";

export type Category = {
  id: string;
  name: string;
  description: string;
  kind: CategoryKind;
  sort_order: number;
  is_archived: boolean;
  updated_at: string;
  image_path: string | null;
  image_alt: string;
};

const inputCls =
  "w-full min-h-11 px-3 rounded-xl bg-night border border-line text-ink text-[15px] focus:border-lavender";
const labelCls = "text-[13px] font-semibold text-muted";
const kindLabel = (k: string) => CATEGORY_KINDS.find((c) => c.key === k)?.label ?? k;

function Fields({ initial, state, idPrefix }: { initial?: Partial<Category>; state: CategoryFormState; idPrefix: string }) {
  const err = state.fieldErrors ?? {};
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-name`} className={labelCls}>Name</label>
        <input id={`${idPrefix}-name`} name="name" defaultValue={initial?.name} maxLength={40} required className={inputCls} />
        {err.name && <span className="text-[13px] text-rose">{err.name}</span>}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-desc`} className={labelCls}>Short description</label>
        <input id={`${idPrefix}-desc`} name="description" defaultValue={initial?.description} maxLength={140} className={inputCls} />
        {err.description && <span className="text-[13px] text-rose">{err.description}</span>}
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className={`${labelCls} mb-1.5`}>Used for</legend>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-line bg-night">
          {CATEGORY_KINDS.map((k) => (
            <label key={k.key} className="relative">
              <input
                type="radio"
                name="kind"
                value={k.key}
                defaultChecked={(initial?.kind ?? "both") === k.key}
                className="peer sr-only"
              />
              <span className="flex items-center justify-center min-h-10 rounded-lg text-[14px] font-semibold text-muted cursor-pointer peer-checked:bg-ink peer-checked:text-night peer-focus-visible:outline-2 peer-focus-visible:outline-lavender">
                {k.label}
              </span>
            </label>
          ))}
        </div>
        {err.kind && <span className="text-[13px] text-rose">{err.kind}</span>}
      </fieldset>
      <ContentImageField folder="categories" label="Cover image" initialPath={initial?.image_path} initialAlt={initial?.image_alt} />
      {(err.image_path || err.image_alt) && <span className="text-[13px] text-rose">{err.image_path ?? err.image_alt}</span>}
    </>
  );
}

function Status({ state }: { state: CategoryFormState }) {
  if (!state.message) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={`text-[14px] ${state.ok ? "text-blue" : "text-rose"}`}>
      {state.message}
    </p>
  );
}

function CreateForm() {
  const [state, action, pending] = useActionState<CategoryFormState, FormData>(createCategory, {});
  return (
    <form
      action={action}
      key={state.ok ? state.message : "create"}
      className="rounded-2xl border border-line bg-surface p-5 flex flex-col gap-4"
    >
      <h2 className="text-[18px] font-semibold">Add a category</h2>
      <Fields state={state} idPrefix="new" />
      <Status state={state} />
      <button type="submit" disabled={pending} className="self-start min-h-11 px-5 rounded-full bg-lavender text-night font-semibold cursor-pointer disabled:opacity-60">
        {pending ? "Adding…" : "Add category"}
      </button>
    </form>
  );
}

function EditForm({ cat, onDone }: { cat: Category; onDone: () => void }) {
  const [state, action, pending] = useActionState<CategoryFormState, FormData>(async (prev, fd) => {
    const r = await updateCategory(prev, fd);
    if (r.ok) onDone();
    return r;
  }, {});
  return (
    <form action={action} className="flex flex-col gap-4 pt-4 mt-4 border-t border-line">
      <input type="hidden" name="id" value={cat.id} />
      <Fields initial={cat} state={state} idPrefix={`e-${cat.id}`} />
      <Status state={state} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="min-h-11 px-5 rounded-full bg-ink text-night font-semibold cursor-pointer disabled:opacity-60">
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onDone} className="min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer">
          Cancel
        </button>
      </div>
    </form>
  );
}

function Row({ cat, first, last }: { cat: Category; first: boolean; last: boolean }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<CategoryFormState | void>) =>
    start(async () => {
      setMsg("");
      const r = await fn();
      if (r && r.message && !r.ok) setMsg(r.message);
    });

  const iconBtn =
    "w-11 h-11 rounded-xl border border-line flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:border-line-3";

  return (
    <li className={`rounded-2xl border border-line p-4 ${cat.is_archived ? "bg-night opacity-70" : "bg-surface"}`} aria-busy={pending}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {cat.image_path && (
          <Image
            src={publicImageUrl("content-images", cat.image_path)!}
            alt={cat.image_alt || ""}
            width={96}
            height={54}
            className="w-24 h-[54px] rounded-lg object-cover border border-line shrink-0"
          />
        )}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[16px] font-semibold">{cat.name}</span>
            <span className="font-mono text-[11px] tracking-[0.08em] uppercase px-2 py-0.5 rounded-full bg-raised text-muted">
              {kindLabel(cat.kind)}
            </span>
            {cat.is_archived && (
              <span className="font-mono text-[11px] tracking-[0.08em] uppercase px-2 py-0.5 rounded-full bg-warn-bg text-lavender">Archived</span>
            )}
          </div>
          {cat.description && <span className="text-[14px] text-muted">{cat.description}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={iconBtn} disabled={first || pending} onClick={() => run(() => moveCategory(cat.id, -1))} aria-label={`Move ${cat.name} up`}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 15l6-6 6 6" /></svg>
          </button>
          <button type="button" className={iconBtn} disabled={last || pending} onClick={() => run(() => moveCategory(cat.id, 1))} aria-label={`Move ${cat.name} down`}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          <button type="button" onClick={() => setEditing((e) => !e)} aria-expanded={editing} className="min-h-11 px-4 rounded-xl border border-line font-semibold text-[14px] cursor-pointer hover:border-line-3">
            Edit
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setCategoryArchived(cat.id, !cat.is_archived))}
            className="min-h-11 px-4 rounded-xl border border-line font-semibold text-[14px] cursor-pointer hover:border-line-3"
          >
            {cat.is_archived ? "Restore" : "Archive"}
          </button>
          {confirmDelete ? (
            <span role="alertdialog" aria-label={`Delete ${cat.name}?`} className="flex items-center gap-2">
              <button type="button" disabled={pending} onClick={() => run(() => deleteCategory(cat.id))} className="min-h-11 px-4 rounded-xl bg-rose text-night font-semibold text-[14px] cursor-pointer">
                Delete for good
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-11 px-3 rounded-xl text-[14px] text-muted cursor-pointer">
                Keep
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-11 px-4 rounded-xl text-rose font-semibold text-[14px] cursor-pointer">
              Delete
            </button>
          )}
        </div>
      </div>
      {msg && <p role="alert" className="mt-2 text-[14px] text-rose">{msg}</p>}
      {editing && <EditForm cat={cat} onDone={() => setEditing(false)} />}
    </li>
  );
}

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [filter, setFilter] = useState<"all" | CategoryKind | "archived">("all");
  const shown = categories.filter((c) =>
    filter === "archived" ? c.is_archived : !c.is_archived && (filter === "all" || c.kind === filter || c.kind === "both"),
  );
  const tabs = [
    { key: "all", label: "Active" },
    { key: "trivia", label: "Trivia" },
    { key: "song_wars", label: "Song Wars" },
    { key: "archived", label: `Archived (${categories.filter((c) => c.is_archived).length})` },
  ] as const;

  return (
    <div className="flex flex-col-reverse lg:flex-row gap-6 items-start">
      <section aria-label="All categories" className="flex-1 min-w-0 w-full flex flex-col gap-4">
        <div role="tablist" aria-label="Filter categories" className="flex gap-1 overflow-x-auto -mx-1 px-1 pb-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={filter === t.key}
              onClick={() => setFilter(t.key)}
              className={`shrink-0 min-h-10 px-4 rounded-full text-[14px] font-semibold cursor-pointer ${
                filter === t.key ? "bg-ink text-night" : "text-muted border border-line"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-3 p-8 text-center text-muted">Nothing here yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {shown.map((c) => {
              const idx = categories.indexOf(c);
              return <Row key={c.id} cat={c} first={idx === 0} last={idx === categories.length - 1} />;
            })}
          </ul>
        )}
      </section>
      <aside className="w-full lg:w-[340px] lg:sticky lg:top-24">
        <CreateForm />
      </aside>
    </div>
  );
}
