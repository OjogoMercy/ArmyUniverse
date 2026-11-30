# Army Universe

A fan-made home for ARMY: Song Wars, daily trivia, sealed polls and a photocard ARMY ID.
Mobile-first website built with **Next.js 16** (App Router, Cache Components) and **Supabase**.

Product spec: [`docs/PRD.md`](docs/PRD.md). Work is delivered in 5 scopes; **All 5 scopes are built**: foundation, Song Wars, Daily Trivia, Sealed Polls, and Home/Profile/Fan Zone.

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

## Scopes 2–4

- **Song Wars** (`/song-wars`, admin `/admin/song-wars`): 4-step tournament builder (details, songs + artwork, rounds & WAT schedule, seeded matchups), Live control (pause/resume, end round, start next, live % switch, KPIs, votes-per-hour, control log), member face-off voting with sealed scores, receipt, and bracket (round tabs on phones, full bracket on desktop). Rounds advance automatically (pg_cron every minute, and on every read). Ties go to the higher seed. +2 Stardust once per round voted.
- **Daily Trivia** (`/trivia`, admin `/admin/trivia`, `/admin/trivia/schedule`): question bank with explanations, difficulty, category, images, CSV import; daily sets scheduled per day/level or auto-drawn; server-timed 15s questions (answers never reach the browser early); one scored set per day, practice for other levels; BORAHAE bracelet, weekly chart, badges and Halo/Moon unlocks.
- **Sealed Polls** (`/polls`, admin `/admin/polls`): raise topics with cover/option images and open/close times; one final vote per member; admins see totals and voter nicknames but nobody can read an individual's choice; pause, close, reopen, announce winner, CSV export, archive. The three design ballots are seeded as drafts.

## Scope 5

- **Home** (`/home`): daily check-in, **Daily Stardust progress** (today's earnings, checklist, bar to next level), the shared universe tinted by the **colour of the week** (members vote for next week's; winners get Universe Painter), Today's lineup (live Song Wars match, trivia status + bracelet, next unsealed ballot), "While you were away" community feed, weekly trivia podium.
- **Profile** (`/me`): photocard studio (stickers, orb, charm, effect, holo, ARMY Star frame; locked items are enforced by the database), bias & wrecker, profile completion (+15), level journey, stats, charm bracelet with progress, ticket stubs, account settings (nickname, planet, email, password, profile picture, delete account).
- **Fan Zone** (landing page): signed-in Borahae sends are saved (batched, rate-limited, Borahae Bringer at 100, feed milestone every 1,000); lighting all 7 stars earns OT7 Keeper.
- **Admin › Schedule** (`/admin/schedule`): 30-day agenda of quizzes, Song Wars rounds and polls with clash flags.
- Account deletion uses `SUPABASE_SECRET_KEY` on the server.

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
