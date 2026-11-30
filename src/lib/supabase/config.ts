// Reads Supabase settings from the environment. Accepts the new
// publishable key or the legacy anon key under either name.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

export function isSupabaseConfigured() {
  return (
    supabaseUrl.startsWith("https://") &&
    !supabaseUrl.includes("your-project-ref") &&
    supabaseKey.length > 20
  );
}

export const NOT_CONFIGURED_MESSAGE =
  "The site isn't connected to Supabase yet. Add your keys to .env.local and restart the dev server.";
