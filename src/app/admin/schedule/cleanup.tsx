"use client";

import { useState, useTransition } from "react";
import { cleanupImages } from "./actions";

/** Manual trigger for the weekly unused-image cleanup. */
export function ImageCleanup() {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <span className="flex flex-col">
        <span className="text-[15px] font-semibold">Unused images</span>
        <span className="text-[13px] text-muted">
          Uploads nothing points to (abandoned forms, replaced pictures) older than a day. Runs weekly on its own.
        </span>
        {msg && <span role="status" className="text-[13px] text-blue mt-1">{msg}</span>}
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setMsg((await cleanupImages()).message))}
        className="shrink-0 min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer disabled:opacity-60"
      >
        {pending ? "Cleaning…" : "Clean up now"}
      </button>
    </div>
  );
}
