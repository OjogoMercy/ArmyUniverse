import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "./config";

// Song Wars is viewable by visitors (read-only); voting needs an account.
const MEMBER_PREFIXES = ["/home", "/trivia", "/polls", "/me", "/admin"];
const GUEST_ONLY = ["/login", "/forgot-password"];

// Refreshes the Supabase session cookie on every request and does the
// optimistic auth redirects. Real authorization happens in the data layer.
export async function updateSession(request: NextRequest) {
  // A failed email link (expired, already used, opened twice) comes back from
  // Supabase as ?error=…&error_code=… on whatever page it lands on. Send it to
  // the login page, which explains it and offers the next step.
  const q = request.nextUrl.searchParams;
  if (q.has("error_code") || (q.has("error") && q.has("error_description"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "?error=link";
    url.hash = "";
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured()) return response;

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;

  const redirectTo = (pathname: string, keepNext = false) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = keepNext ? `?next=${encodeURIComponent(path)}` : "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!signedIn && MEMBER_PREFIXES.some((p) => path === p || path.startsWith(p + "/"))) {
    return redirectTo("/login", true);
  }
  if (signedIn && GUEST_ONLY.includes(path)) {
    return redirectTo("/home");
  }

  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
