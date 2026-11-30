"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { tournamentAction, type TournamentAction } from "./actions";

export function RowActions({ id, status, href }: { id: string; status: string; href: string }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState("");
  const run = (a: TournamentAction) =>
    start(async () => {
      setErr("");
      const r = await tournamentAction(id, a);
      if (!r.ok) setErr(r.message ?? "That didn't work.");
      setConfirm(false);
    });
  const btn = "min-h-11 px-4 rounded-xl border border-line font-semibold text-[14px] cursor-pointer hover:border-line-3 disabled:opacity-50";
  return (
    <div className="flex flex-col items-start sm:items-end gap-1">
      <div className="flex flex-wrap gap-2" aria-busy={pending}>
        <Link href={href} className={`${btn} inline-flex items-center no-underline`}>
          {status === "draft" ? "Edit" : "Live control"}
        </Link>
        {(status === "closed" || status === "scheduled") && (
          <button type="button" className={btn} disabled={pending} onClick={() => run("archive")}>
            Archive
          </button>
        )}
        {status === "archived" && (
          <button type="button" className={btn} disabled={pending} onClick={() => run("restore")}>
            Restore
          </button>
        )}
        {status === "draft" &&
          (confirm ? (
            <span role="alertdialog" aria-label="Delete this draft?" className="flex gap-2">
              <button type="button" className="min-h-11 px-4 rounded-xl bg-rose text-night font-semibold text-[14px] cursor-pointer" disabled={pending} onClick={() => run("delete")}>
                Delete draft
              </button>
              <button type="button" className="min-h-11 px-3 text-[14px] text-muted cursor-pointer" onClick={() => setConfirm(false)}>
                Keep
              </button>
            </span>
          ) : (
            <button type="button" className={`${btn} text-rose`} onClick={() => setConfirm(true)}>
              Delete
            </button>
          ))}
      </div>
      {err && (
        <p role="alert" className="text-[13px] text-rose">
          {err}
        </p>
      )}
    </div>
  );
}
