"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { extensionFor, prepareImage, publicImageUrl, type ImageBucket } from "@/lib/images";

/** Resize, then upload straight to Supabase Storage (storage policies
 *  decide who may write where). Returns the stored path. */
export async function uploadImage(file: File, opts: { bucket: ImageBucket; folder: string; kind: "avatar" | "content" }) {
  const blob = await prepareImage(file, opts.kind);
  const name = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${extensionFor(blob)}`;
  const path = `${opts.folder}/${name}`;
  const { error } = await getBrowserClient()
    .storage.from(opts.bucket)
    .upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });
  if (error) {
    throw new Error(/row-level|unauthori|403/i.test(error.message) ? "You don't have permission to upload there." : "Upload failed. Check your connection and try again.");
  }
  return path;
}

type ContentImageFieldProps = {
  /** Folder inside the content-images bucket, e.g. "categories". */
  folder: string;
  initialPath?: string | null;
  initialAlt?: string;
  /** Form field names for the hidden path + alt text inputs. */
  pathName?: string;
  altName?: string;
  label?: string;
  aspect?: "wide" | "square";
  /** For forms that keep their own state instead of reading hidden inputs. */
  onChange?: (path: string | null, alt: string) => void;
  compact?: boolean;
};

/**
 * Admin image attachment for any content form (PRD §4.9). Uploads as soon
 * as an image is picked, previews it, and writes the stored path + alt
 * text into hidden inputs so the surrounding <form> saves them.
 */
export function ContentImageField({
  folder,
  initialPath = null,
  initialAlt = "",
  pathName = "image_path",
  altName = "image_alt",
  label = "Image",
  aspect = "wide",
  onChange,
  compact = false,
}: ContentImageFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [path, setPathState] = useState<string | null>(initialPath);
  const [alt, setAltState] = useState(initialAlt);
  const setPath = (p: string | null) => {
    setPathState(p);
    onChange?.(p, p ? alt : "");
  };
  const setAlt = (a: string) => {
    setAltState(a);
    onChange?.(path, a);
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = publicImageUrl("content-images", path);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setPath(await uploadImage(file, { bucket: "content-images", folder, kind: "content" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold text-muted" id={`${id}-label`}>
        {label} <span className="font-normal text-faint">· optional</span>
      </span>
      <input type="hidden" name={pathName} value={path ?? ""} />
      <div
        className={`relative overflow-hidden rounded-xl border border-dashed border-line-3 bg-night ${
          aspect === "wide" ? (compact ? "aspect-[16/9] max-w-[320px]" : "aspect-[16/9]") : "aspect-square max-w-[200px]"
        }`}
      >
        {url ? (
          <Image src={url} alt={alt || "Attached image"} fill sizes="(max-width: 640px) 100vw, 340px" className="object-cover" />
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted cursor-pointer hover:text-ink"
            aria-describedby={`${id}-label`}
          >
            <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="10" r="2" />
              <path d="M21 16l-5-5-9 9" />
            </svg>
            <span className="text-[14px] font-semibold">{busy ? "Uploading…" : "Add an image"}</span>
            <span className="text-[12px]">Camera or gallery · JPEG, PNG, WebP</span>
          </button>
        )}
        {busy && url && (
          <span className="absolute inset-0 bg-night/70 flex items-center justify-center text-[14px] font-semibold">Uploading…</span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="sr-only"
        tabIndex={-1}
        aria-label={`${label} file`}
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {url && (
        <div className="flex gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="min-h-10 px-4 rounded-full border border-line-3 text-[14px] font-semibold cursor-pointer">
            Replace
          </button>
          <button type="button" onClick={() => setPath(null)} disabled={busy} className="min-h-10 px-4 rounded-full text-rose text-[14px] font-semibold cursor-pointer">
            Remove
          </button>
        </div>
      )}
      {path && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-alt`} className="text-[13px] font-semibold text-muted">
            Describe the image <span className="font-normal text-faint">(for screen readers)</span>
          </label>
          <input
            id={`${id}-alt`}
            name={altName}
            value={alt}
            onChange={(e) => setAlt(e.target.value.slice(0, 140))}
            placeholder="e.g. Seven lightsticks over a purple crowd"
            className="w-full min-h-11 px-3 rounded-xl bg-night border border-line text-ink text-[15px]"
          />
        </div>
      )}
      {!path && <input type="hidden" name={altName} value="" />}
      {error && (
        <p role="alert" className="text-[13px] text-rose">
          {error}
        </p>
      )}
    </div>
  );
}
