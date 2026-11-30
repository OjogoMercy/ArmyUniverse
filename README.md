# Army Universe

A fan-made home for ARMY: Song Wars, daily trivia, sealed polls and a photocard ARMY ID.
Mobile-first website built with **Next.js 16** (App Router, Cache Components) and **Supabase**.

Product spec: [`docs/PRD.md`](docs/PRD.md). Work is delivered in 5 scopes; **Scope 1 (foundation) is in place.**

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

`.env.local` (see `.env.example`):

| Variable | What |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL (`https://<ref>.supabase.co`; a trailing `/rest/v1/` is ignored) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable (or legacy anon) key |
| `SUPABASE_SECRET_KEY` | Secret key — server only, not used by Scope 1 |
| `NEXT_PUBLIC_SITE_URL` | Public site URL for auth email links |
| `DATABASE_URL` | Postgres URL for migrations (use the **Session pooler** string if your network has no IPv6) |

## Database

Migrations live in `supabase/migrations`. Apply them with:

```bash
npx supabase db push --db-url "<session pooler connection string>"
```

### One-time Supabase dashboard settings

1. **Authentication → URL Configuration**: set *Site URL* to your site, and add
   `http://localhost:3000/auth/confirm` and `https://<your-domain>/auth/confirm` to *Redirect URLs*.
2. **Authentication → Email**: the default Supabase mailer only delivers to your team's addresses and is rate-limited.
   Add a custom SMTP provider before inviting members.
3. **Make yourself an admin**: sign up on the site, then in the SQL editor run
   ```sql
   update public.profiles set role = 'admin' where nickname = 'YourNickname';
   ```
   The Control Centre is at `/admin`.

## What Scope 1 includes

- Design system (tokens, fonts, lightstick/photocard/planet motifs, animations with reduced-motion support)
- Landing page with lightstick playground, ARMY ID sign-up with live photocard preview, Fan Zone
- Email + password auth: sign up, email confirmation, log in, forgot/reset password, log out
- Member shell: sticky header with Stardust ring, bottom tab bar on phones, desktop nav
- Home (first version): greeting, chips, photocard, **daily check-in** ("Raise my lightstick"), level-up moment, live "universe tonight" count
- **Stardust engine** in Postgres: idempotent ledger, 6 levels, level unlocks, check-in streak bonuses (day 3 / day 7), profile-completion award
- Admin Control Centre shell (sidebar → drawer on phones) and **Categories** manager (create, edit, reorder, archive, delete), with an admin action log
- **Images** (PRD §4.9): members set a profile picture on `/me` (camera or gallery on phones); admins attach cover images to categories. Images are resized in the browser (avatars 512px square, content ≤1600px, WebP) and stored in Supabase Storage buckets `avatars` and `content-images`. Reuse `ContentImageField` from `src/components/image-picker.tsx` in any admin form.
- Row Level Security on every table; Stardust can only be awarded by database functions

Song Wars, Trivia, Polls and Profile pages are placeholders until Scopes 2–5.

## Project layout

```
src/
  app/
    page.tsx                 landing
    (auth)/                  login, forgot-password, reset-password
    (member)/                home, song-wars, trivia, polls, me (+ shared header/tab bar)
    admin/                   Control Centre (admins only)
    auth/confirm/route.ts    email link handler
    actions/                 server actions (auth, member)
  components/                shared UI
  lib/
    dal.ts                   session → member (use inside <Suspense>)
    supabase/                server/browser clients, proxy session refresh
  proxy.ts                   session refresh + optimistic auth redirects
supabase/migrations/         schema, functions, RLS
```
