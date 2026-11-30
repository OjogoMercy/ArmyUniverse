import { isSupabaseConfigured } from "@/lib/supabase/config";

/** Shown in development until .env.local has the Supabase keys. */
export function NotConfiguredNotice() {
  if (isSupabaseConfigured()) return null;
  return (
    <p role="status" className="w-full max-w-[480px] rounded-xl border border-rose/50 bg-err-bg px-4 py-3 text-[14px] text-rose">
      Supabase isn’t connected yet. Add your project URL and publishable key to <code>.env.local</code>, then restart the dev server.
    </p>
  );
}
