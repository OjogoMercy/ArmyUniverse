"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { saveAvatar } from "@/app/actions/member";
import { uploadImage } from "./image-picker";
import { publicImageUrl } from "@/lib/images";
import { Planet } from "./art";
import { planetBySlug } from "@/lib/constants";

/** Pick, crop (square), upload and save a profile picture. Works with the
 *  phone camera or photo library through the browser's file picker. */
export function AvatarEditor({
  memberId,
  nickname,
  planet,
  avatarPath,
}: {
  memberId: string;
  nickname: string;
  planet: string;
  avatarPath: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const current = preview ?? publicImageUrl("avatars", avatarPath);
  const p = planetBySlug(planet);

  const pick = (file: File | undefined) => {
    if (!file) return;
    setError("");
    setStatus("Uploading…");
    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);
    start(async () => {
      try {
        const path = await uploadImage(file, { bucket: "avatars", folder: memberId, kind: "avatar" });
        const r = await saveAvatar(path);
        if (!r.ok) throw new Error(r.error);
        setStatus("Saved. Your new picture is live.");
      } catch (e) {
        setPreview(null);
        setStatus("");
        setError(e instanceof Error ? e.message : "Upload failed.");
      } finally {
        URL.revokeObjectURL(localUrl);
        setPreview(null);
        if (input.current) input.current.value = "";
      }
    });
  };

  const remove = () =>
    start(async () => {
      setError("");
      const r = await saveAvatar(null);
      setStatus(r.ok ? "Removed. Your planet is back on your card." : "");
      if (!r.ok) setError(r.error ?? "Couldn't remove it.");
    });

  return (
    <div className="flex flex-col sm:flex-row items-center sm:items-center gap-5 sm:gap-7 rounded-[28px] bg-surface border border-line p-5 sm:p-7">
      <div className="relative w-32 h-32 shrink-0">
        {current ? (
          // A blob: preview URL can't go through the image optimizer.
          <Image
            src={current}
            alt={`${nickname}’s profile picture`}
            fill
            sizes="128px"
            unoptimized={current.startsWith("blob:")}
            className={`rounded-full object-cover border-2 border-lavender/60 ${pending ? "opacity-60" : ""}`}
          />
        ) : (
          <span className="w-full h-full rounded-full bg-night border-2 border-dashed border-line-3 flex items-center justify-center" aria-hidden>
            <Planet c1={p.c1} c2={p.c2} size={96} outline={false} shine />
          </span>
        )}
        <span aria-hidden className="absolute -bottom-1 -right-1 px-2 py-1 rounded-lg bg-rose text-night font-mono text-[10px] font-semibold tracking-[0.08em] rotate-6">
          PC
        </span>
      </div>
      <div className="flex flex-col items-center sm:items-start gap-3 text-center sm:text-left">
        <div className="flex flex-col gap-1">
          <span className="eyebrow text-muted">01 · PROFILE PICTURE</span>
          <span className="text-[15px] text-muted max-w-[44ch]">
            Shown on your photocard and next to your nickname. It’s public, like your nickname. JPEG, PNG or WebP.
          </span>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={pending}
            className="min-h-12 px-6 rounded-full bg-ink text-night font-semibold cursor-pointer disabled:opacity-60"
          >
            {pending ? "Saving…" : current ? "Change picture" : "Add a picture"}
          </button>
          {avatarPath && !pending && (
            <button type="button" onClick={remove} className="min-h-12 px-5 rounded-full border border-line-3 font-semibold cursor-pointer">
              Remove
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          className="sr-only"
          tabIndex={-1}
          aria-label="Choose a profile picture"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <p role="status" className="min-h-5 text-[14px] text-blue">
          {status}
        </p>
        {error && (
          <p role="alert" className="text-[14px] text-rose">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
