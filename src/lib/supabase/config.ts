// Reads Supabase settings from the environment. Accepts the new
// publishable key or the legacy anon key under either name.
// Only the origin is used, so a URL pasted with a path such as
// ".../rest/v1/" still works.
function baseUrl(raw: string | undefined) {
  try {
    return raw ? new URL(raw.trim()).origin : "";
  } catch {
    return "";
  }
}
export const supabaseUrl = baseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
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
