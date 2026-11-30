"use client";

import { useState, useTransition } from "react";
import { changeEmail, changePassword, deleteAccount, updateIdentity, type Result } from "@/app/actions/profile";
import { Planet } from "@/components/art";
import { PLANETS } from "@/lib/constants";

const input = "w-full min-h-11 px-3 rounded-xl bg-night border border-line text-ink text-[15px] focus:border-lavender";
const label = "text-[13px] font-semibold text-muted";

function Msg({ r }: { r: Result | null }) {
  if (!r?.message) return null;
  return <p role={r.ok ? "status" : "alert"} className={`text-[14px] ${r.ok ? "text-blue" : "text-rose"}`}>{r.message}</p>;
}

export function AccountSettings({ nickname, planet }: { nickname: string; planet: string }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Identity nickname={nickname} planet={planet} />
      <div className="flex flex-col gap-4">
        <Email />
        <Password />
      </div>
      <Danger nickname={nickname} />
    </div>
  );
}

function Identity({ nickname, planet }: { nickname: string; planet: string }) {
  const [nick, setNick] = useState(nickname);
  const [pl, setPl] = useState(planet);
  const [r, setR] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="rounded-[22px] border border-line bg-surface p-5 flex flex-col gap-4">
      <span className="eyebrow text-muted">02 · NICKNAME & PLANET</span>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="as-nick" className={label}>Nickname</label>
        <input id="as-nick" value={nick} maxLength={20} onChange={(e) => setNick(e.target.value)} className={input} />
        <span className="text-[12px] text-faint">Public. 3–20 letters, numbers or underscores.</span>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className={`${label} mb-2`}>Home planet</legend>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {PLANETS.map((p) => (
            <button key={p.slug} type="button" aria-pressed={pl === p.slug} onClick={() => setPl(p.slug)} className={`flex flex-col items-center gap-1 py-2 rounded-xl border font-mono text-[10px] cursor-pointer ${pl === p.slug ? "border-ink bg-raised" : "border-line"}`}>
              <Planet c1={p.c1} c2={p.c2} size={30} outline={false} />
              {p.name}
            </button>
          ))}
        </div>
      </fieldset>
      <Msg r={r} />
      <button type="button" disabled={pending || (nick === nickname && pl === planet)} onClick={() => start(async () => setR(await updateIdentity({ nickname: nick, planet: pl })))} className="self-start min-h-11 px-5 rounded-full bg-ink text-night font-semibold cursor-pointer disabled:opacity-40">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}

function Email() {
  const [email, setEmail] = useState("");
  const [r, setR] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="rounded-[22px] border border-line bg-surface p-5 flex flex-col gap-3">
      <span className="eyebrow text-muted">03 · EMAIL</span>
      <label htmlFor="as-email" className={label}>New email <span className="font-normal text-faint">· private, never shown</span></label>
      <input id="as-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
      <Msg r={r} />
      <button type="button" disabled={pending || !email} onClick={() => start(async () => setR(await changeEmail(email)))} className="self-start min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer disabled:opacity-40">
        {pending ? "Sending…" : "Change email"}
      </button>
    </div>
  );
}

function Password() {
  const [pw, setPw] = useState("");
  const [r, setR] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="rounded-[22px] border border-line bg-surface p-5 flex flex-col gap-3">
      <span className="eyebrow text-muted">04 · PASSWORD</span>
      <label htmlFor="as-pw" className={label}>New password</label>
      <input id="as-pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="8+ characters" className={input} />
      <Msg r={r} />
      <button type="button" disabled={pending || pw.length < 8} onClick={() => start(async () => { const res = await changePassword(pw); setR(res); if (res.ok) setPw(""); })} className="self-start min-h-11 px-5 rounded-full border border-line-3 font-semibold cursor-pointer disabled:opacity-40">
        {pending ? "Saving…" : "Change password"}
      </button>
    </div>
  );
}

function Danger({ nickname }: { nickname: string }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [r, setR] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="lg:col-span-2 rounded-[22px] border border-rose/40 bg-err-bg/40 p-5 flex flex-col gap-3">
      <span className="eyebrow text-rose">DELETE MY ARMY ID</span>
      <p className="text-[14px] text-muted">
        This permanently deletes your account, photocard, Stardust, streaks, votes and history. It can’t be undone.
      </p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="self-start min-h-11 px-5 rounded-full border border-rose text-rose font-semibold cursor-pointer">
          Delete my account…
        </button>
      ) : (
        <div className="flex flex-col gap-2" role="alertdialog" aria-label="Confirm account deletion">
          <label htmlFor="as-del" className={label}>Type your nickname <strong className="text-ink">{nickname}</strong> to confirm</label>
          <input id="as-del" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" className={`${input} max-w-[320px]`} />
          <Msg r={r} />
          <div className="flex gap-2">
            <button type="button" disabled={pending || confirm !== nickname} onClick={() => start(async () => setR(await deleteAccount(confirm)))} className="min-h-11 px-5 rounded-full bg-rose text-night font-semibold cursor-pointer disabled:opacity-40">
              {pending ? "Deleting…" : "Delete forever"}
            </button>
            <button type="button" onClick={() => { setOpen(false); setConfirm(""); }} className="min-h-11 px-4 text-muted cursor-pointer">Keep my ARMY ID</button>
          </div>
        </div>
      )}
    </div>
  );
}
