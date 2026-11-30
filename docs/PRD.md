# Army Universe — Product Requirements Document

| | |
|---|---|
| **Version** | 0.3 (draft) |
| **Date** | 30 Nov 2026 |
| **Source design** | `Army Universe.html` (9 screens: Landing, Home, Song Wars, Daily Trivia, Polls, Profile, Admin › Tournament builder, Admin › Live control, Admin › Polls) |
| **Primary platform** | Responsive website, phones first (not a native app) |
| **Stack** | Next.js (App Router) + Supabase (Postgres, Auth, Storage, Realtime) |
| **Status** | Stack, notifications and Stardust economy confirmed (v0.2). Remaining open questions in §11 |

**Changes in v0.3:** images added — admins can attach images to everything they create, members can set a profile picture (§4.9).

**Changes in v0.2:** stack set to Next.js + Supabase; notifications removed; admin content tools added (trivia bank, categories, challenge scheduling, publishing lifecycle); Stardust rewards, 6 named levels with unlocks, and a Daily Stardust progress widget added.

---

## 1. Overview

Army Universe is a fan-made community site for BTS's fandom (ARMY). Members create a personal "ARMY ID" (a photocard-style profile), then come back daily to play trivia, vote in a song tournament ("Song Wars"), cast sealed ballots on fan-project polls, and collect cosmetic rewards for their profile and lightstick. A small admin team runs tournaments and polls from a Control Centre.

The design language is a dark "night sky" theme with paper/scrapbook artefacts (ticket stubs, ballots, toploaders, washi tape, bead bracelets) and a customisable lightstick as the recurring motif.

### 1.1 Problem
Fan activity is spread across group chats and social platforms where fun, recurring activities (song face-offs, trivia, fan-project decisions) are run manually, results are hard to keep fair, and there is no persistent identity or reward for showing up.

### 1.2 Goals
1. Give every member a public, personalised identity (nickname, planet, bias, decorated photocard) while keeping email and votes private.
2. Create a daily habit loop: one trivia set per day, streak bracelet, stardust, unlockable cosmetics.
3. Run fair, tamper-resistant community voting (Song Wars bracket, sealed polls) that admins can operate without engineering help.
4. Work well on low-to-mid-range Android phones on mobile data (the design's schedule uses WAT / Africa/Lagos time, which suggests a West African core audience).

### 1.3 Non-goals (v1)
- Native iOS/Android apps — this is a website only.
- Notifications of any kind (email reminders, web push, in-app alerts).
- Chat, DMs, comments, or user-generated posts.
- Streaming/music playback or any official BTS media.
- Monetisation, payments, merch.
- Admin "Members" page (marked **Soon** in the design). The admin "Trivia bank" **is** in v1 (Scope 3).

---

## 2. Users and roles

| Role | Description | Access |
|---|---|---|
| **Visitor** | Not signed in | Landing page, Fan Zone toys (local only), "Peek at Song Wars" (read-only) |
| **Member (ARMY)** | Signed-in user with an ARMY ID | All member features |
| **Admin** | Trusted organiser (e.g. "Purple Captain", "Lilac Admin") | Member features + Control Centre |

Public member data: nickname, planet, bias/wrecker, photocard cosmetics, badges, leaderboard points.
Private member data: email, password, individual votes (Song Wars and polls), individual trivia answers.

---

## 3. Scopes (delivery plan)

The work is split into **5 scopes**. Scope 1 is the foundation; Scopes 2–4 are independent feature verticals that can be built in parallel once Scope 1 lands; Scope 5 aggregates everything and goes last.

```
Scope 1  Foundation, design system & onboarding
   ├── Scope 2  Song Wars (member + admin)
   ├── Scope 3  Daily Trivia & streaks
   ├── Scope 4  Sealed Polls (member + admin)
   └──────────► Scope 5  Home, Profile & Fan Zone (needs 2–4 for real data)
```

| # | Scope | Screens from design | Summary |
|---|---|---|---|
| 1 | **Foundation, design system & onboarding** | Landing, sign-up form, log-in, app shell for member + admin, Admin › Categories *(new)* | Next.js + Supabase setup, tokens, fonts, shared components, responsive nav, auth, ARMY ID creation, **profile pictures + shared image uploads**, roles, **Stardust & levels engine + daily check-in**, **categories**, **shared publishing lifecycle** (draft → scheduled → live → paused → archived) |
| 2 | **Song Wars** | Song Wars, Admin › Tournament builder, Admin › Live control | Bracket tournaments end to end: songs + artwork, matchups, schedule, vote, sealed scores, round progression, live monitoring, archive |
| 3 | **Daily Trivia & streaks** | Daily Trivia, Admin › Trivia bank *(new)*, Admin › Daily quiz schedule *(new)* | Admin question bank (answers, explanations, difficulty, category), daily quiz scheduling, 5 timed questions, scoring, streak bracelet, weekly leaderboard |
| 4 | **Sealed Polls** | Polls, Admin › Polls, Home "colour of the week" | Admin-raised ballots, one sealed vote per member, admin-only results, close/reopen, archive, export, announce |
| 5 | **Home, Profile, Fan Zone & schedule overview** | Home, Profile, Landing › Fan Zone, Admin › Schedule *(new)* | Logged-in dashboard, **Daily Stardust progress**, level journey + unlocks, photocard studio, badges/charms, stats, activity history, OT7 constellation, Borahae counter; admin calendar of all scheduled challenges |

Screens marked *(new)* are not in the design file. They are built in the existing admin visual language (dark Control Centre, sidebar, forms and tables as in Tournament builder / Admin › Polls).

### 3.1 Admin responsibilities (confirmed)

| Content | Admin responsibilities | Scope |
|---|---|---|
| Trivia | Create questions, answers, explanations and difficulty | 3 |
| Song Wars | Add songs, album artwork and matchups | 2 |
| Categories | Create and manage categories | 1 |
| Challenges | Schedule daily quizzes and voting competitions | 2, 3, 4 (each schedules its own); overview in 5 |
| Publishing | Preview, publish, pause and archive content | 1 (shared lifecycle), applied in 2, 3, 4 |

Detailed requirements for each scope are in §5–§9.

---

## 4. Cross-cutting requirements

### 4.1 Mobile-first responsiveness (highest priority)

The design files are drawn at 1440 px and rely on `flex-wrap` / `auto-fit` grids with **no media queries**. That wraps acceptably in many places but breaks in several. The build must be designed phone-first and then enhanced.

**Breakpoints**

| Name | Width | Notes |
|---|---|---|
| `sm` (phone) | < 640 px | Primary target. Test at 360 × 740 and 390 × 844. |
| `md` (tablet) | 640–1023 px | Two-column where the design has a side rail. |
| `lg` (desktop) | ≥ 1024 px | Matches the design; max content width 1280 px. |

**Global rules**
- No horizontal page scroll at 320 px and up. Horizontal scroll is allowed only inside clearly bounded containers (chip rows, bracket rounds, tables) with a visible affordance.
- Touch targets ≥ 44 × 44 px (the design mostly already does this — keep it).
- Side padding 16 px on phones (design uses 32 px), 24 px on tablets.
- Decorative rotations (tilted cards, tickets) reduced or removed on phones where they cause clipping.
- Display type clamps need lower phone minimums (e.g. hero "ARMY" ≥ 72 px, "a UNIVERSE" ≥ 48 px) so lines don't overflow at 360 px.
- Sticky side rails (`position: sticky` previews/summary) become inline sections on phones.
- Primary action on long phone screens (cast vote, seal ballot, next question, publish) is reachable without scrolling back: sticky bottom action bar where specified.
- Respect `prefers-reduced-motion` (already in the design) and safe-area insets on notched phones.

**Navigation**
- Phone, member: top bar with logo + stardust pill; **bottom tab bar** with Home · Song Wars · Trivia · Polls · Me. (The design's top nav of 5–6 links wraps to 2–3 lines on a phone.)
- Phone, visitor: logo + "Get your ARMY ID" button; other links in a menu sheet.
- Tablet/desktop: top nav as designed.
- Admin on phone: sidebar collapses into a menu drawer from the top bar.

**Per-screen phone adaptations** (called out again in each scope)

| Screen | Problem at phone width | Required behaviour |
|---|---|---|
| Landing › Inside the universe | 4 rotated cards with staggered offsets | Single column or horizontal snap carousel; no offsets |
| Landing › Join form | 40 px paper padding; live photocard preview is a sticky side panel | 20 px padding; compact preview card above the form (or collapsible) |
| Landing › Fan Zone | OT7 stars use absolute pixel positions in a 560 px box | Positions as percentages of an SVG viewBox so it scales to width |
| Song Wars › Face-off | Two song cards side by side | Stack vertically with "VS" divider; vote buttons full width |
| Song Wars › Bracket | Fixed `min-width: 1000px` | Round-by-round view: round tabs + vertical list of match cards; full bracket stays for `lg` |
| Trivia | Answers grid + right rail | Single-column answers; bracelet + leaderboard move below the game |
| Polls | Envelope list beside ballot | Envelopes as a horizontal chip/card row above the ballot; sticky "seal my vote" bar |
| Profile | Photocard beside a 5-section studio | Card preview pinned at top (shrinks on scroll); studio sections as tabs or accordion |
| Admin tables (songs, live matches, voters) | `min-width` 420–760 px | Render as stacked cards on phones |
| Admin › Tournament builder | 4-step stepper + summary rail | Compact stepper ("Step 2 of 4"); summary rail collapses under the step panel |

### 4.2 Design system
- **Colours** (from design): background `#10111B`, surface `#191B2B`, raised `#222538`, border `#2C2F45` / `#3A3E58` / `#4A4E6A`, ink `#F2EFEA`, muted `#A5A8B8` / `#8A8D9F`, accents lavender `#B9A0F8`, electric blue `#829BFF`, soft rose `#E9A7C7`, paper `#F2EFEA` with ink `#10111B`.
- **Fonts**: Bricolage Grotesque (display, 800), Instrument Serif italic (accent words), Inter (body), JetBrains Mono (labels/eyebrows, uppercase, tracked). Self-host subsets; `font-display: swap`.
- **Motifs/components**: lightstick SVG (orb colour, charm, effect), photocard in toploader (holo foil animation), marquee ticker, ticket stub, ballot paper, bead bracelet, planet avatar, pill buttons, segmented controls, switch, stepper, toasts/status lines.
- **Accessibility**: the design already uses proper roles (`radiogroup`, `tablist`, `switch`, `timer`, `status`, `alertdialog`), `aria-pressed`, and focus outlines. Keep all of it; target WCAG 2.2 AA.

### 4.3 Time and scheduling
- All schedules are stored in UTC and displayed in the member's local time zone. Admin scheduling inputs default to **WAT (Africa/Lagos)** as in the design.
- "Day" boundaries (trivia reset, streaks, daily active count) use one configurable community time zone (default WAT, midnight) so streaks are fair for everyone.

### 4.4 Integrity and privacy
- Sealed results are enforced **server-side**: vote totals for sealed polls and sealed Song Wars rounds must never be returned to non-admin clients (not just hidden in the UI).
- One vote per member per match / per ballot, enforced by unique constraints. Song Wars votes can be changed until the round closes; poll ballots are final once sealed.
- Trivia: correct answers are never sent to the client before the member answers; timing is validated on the server.
- Admins see aggregates and *who* voted (nicknames only), never which option an individual chose.
- Email verification on sign-up; rate limits on sign-up, log-in, and vote endpoints.

### 4.5 Performance (low-end Android, mobile data)
- First load of the landing page ≤ 200 KB compressed JS, LCP ≤ 2.5 s on a mid-range phone over 4G.
- Lazy-load below-the-fold sections and album artwork; serve artwork resized (≤ 256 px thumbnails).
- Decorative animations (marquee, holo, star field) must not drop frames; pause when off-screen.

### 4.6 Legal
- Footer disclaimer on every page: "Fan-made community · not affiliated with BTS, BIGHIT MUSIC or HYBE."
- Album artwork uploaded by admins is a rights risk; artwork is optional and the design's initials-tile fallback must look complete on its own.
- Privacy policy and terms pages (simple) linked from the footer and sign-up form.

### 4.7 Technical approach (confirmed)
- **Frontend**: Next.js (App Router, TypeScript). Server Components for data-heavy pages (Home, Profile, admin tables); Client Components only for interactive pieces (lightstick, trivia timer, voting, studio). Route groups: `(public)`, `(member)`, `admin`. Fonts via `next/font` (self-hosted subsets); images via `next/image`.
- **Backend**: Supabase.
  - **Auth**: email + password with email verification; `@supabase/ssr` for cookie sessions; middleware protects member and admin routes.
  - **Postgres + Row Level Security**: sealed vote totals and trivia answers are unreadable to non-admins at the database level. Votes, trivia answers and Stardust awards go through server-side functions (RPC or Next.js server actions using the service role), never direct client inserts.
  - **Storage**: album artwork bucket (admin write, public read), resized on upload.
  - **Realtime**: Live control KPIs and the Home "universe tonight" count.
  - **Scheduled jobs** (pg_cron): close Song Wars rounds and polls on time, publish scheduled content, roll the community day.
- **Environment variables** (to be supplied in `.env.local`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only, never exposed to the browser).
- Schema changes are kept as SQL migrations in the repo (`supabase/migrations`), with a seed script for sample songs, trivia and polls.

### 4.8 Publishing lifecycle (shared by all admin content)
Trivia questions, daily quizzes, Song Wars tournaments and polls share one status model:

| Status | Meaning | Visible to members |
|---|---|---|
| Draft | Being edited | No |
| Scheduled | Ready, goes live at a set time | No (Song Wars may show a "starts in" teaser) |
| Live | Open for play/voting | Yes |
| Paused | Temporarily frozen; clocks stop | Yes, with a "Back soon" state |
| Closed | Voting/play ended, results revealed per rules | Yes |
| Archived | Removed from member views, kept for records and stats | No (still counted in members' history) |

Every admin content screen offers **Preview** (renders the member view with draft data, visible only to admins) before Publish. All status changes are written to an admin action log (who, what, when).

### 4.9 Images (added v0.3)
Admins can attach images to anything they create, and every member can set a profile picture. Uploading works from any phone browser (camera or photo library) and from desktop.

**Where images can be attached**

| Content | Image(s) | Scope |
|---|---|---|
| Member profile | Profile picture (square). Shown on the photocard, header pill, leaderboards, voter lists. Planet art is the fallback. | 1 |
| Categories | Cover image | 1 |
| Song Wars | Tournament cover; album artwork per song (initials tile stays as fallback) | 2 |
| Trivia | Optional image per question (shown above the question, e.g. an album cover or stage photo) | 3 |
| Polls | Ballot cover; optional image per answer option | 4 |
| Home / announcements | Banner images for admin announcements | 5 |

**Rules**
- Accepted: JPEG, PNG, WebP (iPhone photos arrive as JPEG via the browser). Up to 10 MB picked; the browser resizes and compresses before upload so phones on mobile data send small files: profile pictures are cropped square to 512 px, content images capped at 1600 px on the long side, saved as WebP (JPEG fallback). Stored files are capped at 2 MB.
- Every image picker shows a preview before saving, lets you replace or remove it, and asks admins for **alt text** (short description) for accessibility.
- **Storage** (Supabase Storage): `avatars` bucket — members can only write inside their own folder; `content-images` bucket — admin write only. Both are publicly readable (profile pictures are public, like nicknames). Replacing an image deletes the old file.
- **Moderation**: admins can remove any member's profile picture (from the Members page when it arrives; via SQL until then). The terms ask members not to upload other people's private photos or explicit content.
- **Rights**: as with album art, admins are responsible for images they upload; every image is optional and layouts must look complete without one.

---

## 5. Scope 1 — Foundation, design system & onboarding

### 5.1 Objective
Everything other scopes depend on: the app shell, the visual system, accounts, the ARMY ID, roles, and a shared rewards/activity ledger.

### 5.2 User stories
- As a visitor, I can understand what Army Universe is from the landing page and play with the lightstick toy without signing up.
- As a visitor, I can create my ARMY ID (nickname, email, password, home planet, bias & wrecker, "quick ARMY check") and see my photocard update live while I fill the form.
- As a member, I can log in and log out, and reset my password.
- As an admin, I can reach the Control Centre; non-admins cannot.

### 5.3 Functional requirements

**Landing page** (`/`)
- Header: logo, links (Song Wars, Trivia, Polls, Fan Zone anchor), "Log in", primary "Get your ARMY ID".
- Hero: "ARMY a UNIVERSE" poster type, tagline, CTAs "Get your ARMY ID" and "Peek at Song Wars".
- Lightstick playground: colour chips (Lavender, Rose, Blue, Ivory), glowing lightstick, a row of 16 mini sticks, "Start the purple ocean wave" toggle (animates the row). Local state only.
- Marquee ticker of features.
- "Inside the universe": four feature cards linking to Song Wars, Trivia, Polls, ARMY ID.
- Join form (see below) + live photocard preview.
- Fan Zone (built in Scope 5; Scope 1 provides the section placeholder).
- Footer with disclaimer and (for admins) Admin link. *Note: the design shows a public "ADMIN" footer link; recommend showing it only to signed-in admins.*

**ARMY ID application (sign-up)**
| Field | Rules |
|---|---|
| 01 Nickname | Required, 3–20 chars, unique (case-insensitive), letters/digits/underscore, profanity filter. Public. |
| 02 Email | Required, valid, unique, verified by email link. Private. |
| 03 Password | Required, ≥ 8 chars. |
| 04 Home planet | One of: Lilac Moon, Stardust, Nebula, Comet, Moonbeam, Galaxy. Default Lilac Moon. *(Admin voter table also shows "Aurora" — confirm list.)* |
| 05 Bias, then bias wrecker | Tap once = bias, tap another = wrecker, tap again to clear. Members: RM, Jin, SUGA, j-hope, Jimin, V, Jung Kook. Optional. |
| 06 Quick ARMY check | "What does 'Borahae' mean?" — correct answer "I purple you". Shows ✓/✕ feedback. *Confirm whether a correct answer is required to submit.* |

- Live preview card shows nickname (fallback "YourNickname"), planet, bias tag ("V BIASED" / "NO BIAS YET").
- Submit "Print my ARMY ID" → account created → assign sequential ID number (e.g. No. 0147) → award **New Recruit** badge → land on Home.
- "Already have an ID? Log in" link.

**Log in** — the design links to Home but has no log-in screen. Build a simple screen in the same paper-form style: email, password, "Forgot password", link to sign up.

**App shell** — member header/bottom tab bar (§4.1) with nickname, level emoji and Stardust balance; admin shell with top bar ("Control Centre", "View member site", admin name) and sidebar sections: Song Wars › Tournament builder, Live control; Trivia › Question bank, Daily quizzes; Community › Polls; Content › Categories, Schedule; Members (Soon).

**Stardust engine** (used by every scope) — see §5.6 for the reward table, levels and unlocks.
- `stardust_ledger`: one row per award (member, reason, amount, reference id, community day). A unique key on (member, reason, reference) makes every award idempotent, so double taps or retries can never pay twice.
- Lifetime Stardust = sum of the ledger; it never goes down. Level is derived from lifetime Stardust.
- One server-side function, `award(member, reason, ref)`, records the activity event, inserts the ledger row, recomputes the level, and grants any level unlocks or badges. Features never write to the ledger directly.
- When a member levels up, the next page they open shows a short level-up moment (new level name, emoji, what it unlocked). This is an in-page moment, not a notification.

**Daily check-in** — the first time a signed-in member taps **"Raise my lightstick"** on Home each community day, they check in (+5). Their light joins the shared universe for that day. The check-in streak counts consecutive days with a check-in.

**Activity & badges** (used by Scopes 2–5)
- `activity_events` (type, payload, timestamp) — feeds Profile "ticket stubs" and Home "While you were away".
- `badges` catalogue + `member_badges`; `unlockables` catalogue (orb colours, charms, effects, frames) + `member_unlocks` with a `source` (level, streak, achievement).

**Categories** (Admin › Categories, new screen)
- Admins create, rename, reorder, and archive categories. Each has a name, short description, and type (trivia, Song Wars, or both).
- Seeded with the design's Song Wars categories (Title tracks, B-sides & deep cuts, Solo era, Stages) and trivia categories (e.g. Eras & albums, Members, Fandom lore, Firsts & records).
- A category in use can be archived but not deleted. Archived categories disappear from pickers but keep their history.

### 5.4 Data model (initial)
`profiles` (id, nickname, planet, bias, wrecker, army_no, joined_at, role, profile_completed_at) · `photocard_settings` (member_id, orb, charm, effect, frame, holo, stickers[]) · `stardust_ledger` · `levels` (6 rows, see §5.6) · `checkins` (member, community_day) · `activity_events` · `badges`, `member_badges` · `unlockables`, `member_unlocks` · `categories` · `admin_actions_log` · `community_settings` (time zone, colour of the week, Stardust reward values).

### 5.5 Acceptance criteria
- Landing and sign-up pass the phone checks in §4.1 at 360 px with no horizontal scroll.
- Duplicate nickname/email shows an inline error without clearing the form.
- A non-admin requesting any admin route or admin API gets 403.
- Lighthouse mobile: Performance ≥ 80, Accessibility ≥ 95 on the landing page.
- Calling `award` twice with the same reason and reference results in exactly one ledger row.
- Checking in twice on the same community day awards +5 once.

### 5.6 Stardust rewards, levels and unlocks (confirmed)

**Rewards (v1).** Values are stored in `community_settings` so admins can adjust them later without a deploy.

| Action | Frequency | Stardust | Scope |
|---|---|---|---|
| Daily check-in | Once per community day | +5 | 1 |
| Cast a vote | Once per eligible poll (see note) | +2 | 2, 4 |
| Complete daily trivia | Once per day (the scored set) | +3 | 3 |
| Correct trivia answer | Per correct answer in the scored set | +2 | 3 |
| Complete your profile | One time | +15 | 5 |
| 3-day check-in streak | Bonus on reaching day 3 | +3 | 1 |
| 7-day check-in streak | Bonus on reaching day 7 | +5 | 1 |

- **Eligible poll**: each sealed poll ballot earns +2 once. For Song Wars, the assumption is +2 **once per round** you vote in (not per match), so a 32-match round can't be farmed for 64 Stardust. *Confirm in §11.*
- **Complete your profile**: nickname, planet, bias, bias wrecker set, and the photocard saved at least once.
- **Streak bonuses**: paid each time a streak reaches day 3 and day 7. After day 7 the streak keeps counting but pays no further bonus until it breaks and restarts. *Confirm in §11.*
- Practice trivia sets, Borahae sends, Fan Zone stars, and colour-of-the-week votes earn no Stardust (they still count toward badges).
- **Daily maximum** for a typical day without open polls: 5 (check-in) + 3 (trivia) + 10 (5 correct) = **18**, plus +2 per poll or Song Wars round voted and any streak bonus.

**Trivia score vs Stardust.** The trivia game keeps its own **score** from the design (level points + speed bonus), which ranks the weekly leaderboard. **Stardust** is separate and follows the table above. The trivia results screen shows both, e.g. "Score 112 · +11 Stardust".

**Levels — "Your ARMY journey"** (replaces the design's numeric "LV 12")

| # | Level | Lifetime Stardust | Unlock |
|---|---|---|---|
| 01 | 🌱 New ARMY | 0–49 | Default profile |
| 02 | ⭐ Rising ARMY | 50–149 | Profile badge |
| 03 | 💜 Purple Heart | 150–299 | Exclusive lightstick colour (proposed: Moon silver orb) |
| 04 | 🌟 ARMY Star | 300–499 | Special profile frame (photocard/toploader frame) |
| 05 | 🪐 Cosmic ARMY | 500–799 | Exclusive lightstick effect (new effect, design needed) |
| 06 | ✨ Universe Legend | 800+ | Legendary profile badge and animation |

- The level shows wherever the design shows "LV 12": header pill, Home chips, Profile header, photocard, and leaderboards (emoji next to nickname).
- **Unlocks from levels are separate from achievement unlocks in the design.** The Halo effect (7-day trivia bracelet) and Moon charm (30-day trivia bracelet) stay as streak rewards. Moon silver moves from "vote in the Song Wars final" to the Purple Heart level.
- **Design assets needed** (not in the design file): Rising ARMY badge, ARMY Star frame, Cosmic ARMY lightstick effect, Universe Legend badge + animation, level-up moment.
- **Pacing check**: a member who checks in daily, completes trivia with 3/5 correct, and keeps a streak earns about 15/day (14 a day plus ~8 in streak bonuses each week), so they reach Purple Heart in ~10 days, ARMY Star in ~3 weeks, and Universe Legend in ~7–8 weeks. Voting in polls and Song Wars rounds speeds this up.

---

## 6. Scope 2 — Song Wars

### 6.1 Objective
Run single-elimination song tournaments: admins build and schedule them; members vote match by match; results stay sealed until each round closes.

### 6.2 Member experience (`/song-wars`)
- **Poster head**: tournament title + subtitle ("season one · 64 songs, one ARMY favourite"), round countdown (D·H·M), round strip (R64 DONE · R32 LIVE · Sweet 16 DEC 3 · QF · SF · Final).
- **Face-off**: current match header ("LEFT HALF · MATCH 01 / 08 · YOU'VE VOTED 3 / 16"), note "Live scores sealed until the round closes". Two cards (Ivory corner / Rose corner) with seed, artwork (or initials tile), year, title, album, and "Light it up" button. Selected side shows "YOUR PICK ✦" and the other dims.
- After voting: vote-receipt ticket ("Your light is with Spring Day · REVEAL WHEN ROUND CLOSES") with Previous / Next match. Before voting: helper text + Previous / Skip.
- Votes can be changed until the round closes.
- **Bracket**: Left half / Right half tabs; current round matches (tap to jump to that match; ✦ marks your pick); later rounds show TBD; winners fill in when each round closes.
- **States**: no active tournament (empty state + last champion), scheduled (countdown to start), live, paused ("Back soon" — clock frozen), round ended (winners revealed), tournament complete (champion reveal).
- If admin enables "Show live % to members", show the split on each card.
- Visitors can view (read-only) and are prompted to get an ARMY ID to vote.
- **Phone**: cards stacked with "VS" divider; sticky bottom bar with Prev / Next; bracket as round tabs + vertical match list.

### 6.3 Admin › Tournament builder (`/admin/tournaments/new`)
4-step wizard with a summary rail and "Save draft":
1. **Details** — Title (≤ 60), Description (≤ 240 with counter), Category (Title tracks · B-sides & deep cuts · Solo era · Stages), "Show live percentages to members" switch (default off).
2. **Songs** — add song (title, artist default "BTS", album optional, artwork upload optional); duplicate-title check; table with seed, song, album, artwork upload/replace, move up/down, remove. List order = seed order; songs beyond bracket size are "Bench". Counter "16 of 16 · Bracket full".
3. **Rounds & schedule** — number of rounds 3–6 (8–64 songs), voting time per round (12/24/48/72 h), start date + time (WAT), computed end date, round timeline with windows and match counts.
4. **Preview & publish** — seeding "By list order" (1 v N, 2 v N-1…) or "Random draw" with "Shuffle again"; first-round matchups; start mode "Schedule for start date" / "Start voting now"; Publish.
- **Ready-to-publish checklist**: title set; bracket filled; artwork complete (warning only); schedule set. Publish is disabled until blockers clear.
- **Category** comes from the shared categories list (Scope 1) rather than the fixed four in the design.
- **Matchups**: in addition to the two seeding modes, admins can hand-edit first-round pairs by swapping two songs between slots.
- **Preview**: "Preview as member" opens the Song Wars page with this draft's data (admins only).
- After publishing: banner "Published. … opens Mon 7 Dec, 18:00." + link to Live control. *(The design's "Members get a reminder an hour before" line is removed — no notifications.)*
- Edit/delete drafts; a published tournament can only be edited before it starts.
- **Archive**: a finished (or abandoned) tournament can be archived. It leaves the member Song Wars page, but members' votes and the champion stay in their history and stats.
- A tournaments list page (`/admin/tournaments`) shows all tournaments by status (Draft, Scheduled, Live, Paused, Closed, Archived).

### 6.4 Admin › Live control (`/admin/tournaments/:id/live`)
- Status pill (Live / Paused / Round ended), round name, closing time.
- Actions: **Pause voting** (members see "Back soon", clock frozen), **Resume**, **End round** (confirm dialog: votes lock, winners revealed, next round built), **Start the next round**.
- KPIs: votes this round, unique voters, turnout % of members, votes in the last hour (+/- vs previous hour).
- Votes-per-hour bar chart (last 24 h) with hover/focus readout.
- "What members see" preview + "Show live % to members" switch.
- Control log (last actions with timestamps, which admin).
- Live split table: #, song A, split bar, song B, total votes, status (Clear lead / Close race ≤ 5 pts / "X advances"); sort by bracket order, closest, most votes.
- **Phone**: KPI cards 2×2, table as match cards, action buttons full width.

### 6.5 Rules
- Rounds close automatically at their scheduled end (server job); admins can end early.
- Tie-break at close: higher seed advances (confirm, §11).
- Each vote records an activity event. Stardust: **+2 once per round** in which the member votes (§5.6). Badge **Song Warrior** at 50 votes.

### 6.6 Data model
`tournaments` (status per §4.8, category_id) · `tournament_songs` (seed, artwork) · `rounds` (window, status) · `matches` (round, slot, song_a, song_b, winner) · `match_votes` (match_id, member_id, side; unique per match+member) · `admin_actions_log`.

### 6.7 Acceptance criteria
- A non-admin client cannot get match totals for a sealed round through any API.
- Ending a round produces the correct next-round pairings and reveals winners to members within 1 minute.
- The 64-song bracket is fully usable on a 360 px phone without horizontal page scroll.

---

## 7. Scope 3 — Daily Trivia & streaks

### 7.1 Objective
A five-question daily quiz that drives the daily return habit through the BORAHAE streak bracelet and a weekly leaderboard.

### 7.2 Member experience (`/trivia`)
- **Start**: pick level — 01 ARMY in training (+10 per correct), 02 Purple Ocean (+20), 03 Golden ARMY (+30); "Start today's set".
- **Play**: progress pips (5), level name + running score, 15-second countdown ring (turns rose at ≤ 5 s), question number, question, 4 answers A–D. On answer or timeout: lock answers, mark correct (✓ CORRECT) and your wrong pick (YOUR ANSWER), feedback line, "Next question →" / "See my results".
- **Scoring**: correct = level points + seconds remaining (speed bonus). Timeout = 0.
- **Explanation**: after each answer locks, show the admin-written explanation under the feedback line (e.g. "V coined 'Borahae' at a 2016 fan meeting."). Not in the design; styled like the feedback line.
- **Done**: "x/5", tone line (≥ 4 "a certified Golden ARMY moment", ≥ 2 "solid…", else "every ARMY starts somewhere"), score and Stardust earned ("Score 112 · +11 Stardust", §5.6), unlock message if the bracelet completes, "Equip the Halo" (→ Profile), "Practise another level".
- **Rail**: streak bracelet (one letter of BORAHAE per consecutive day; 7 days unlocks **Halo** effect; 30 days unlocks **Moon** charm), weekly leaderboard "The chart" (resets Sunday) with rank, movement ▲/▼, nickname, points; your row highlighted.
- **Phone**: one-column answers sized for thumbs; timer and question stay visible without scrolling; rail moves below.

### 7.3 Rules
- **One scored set per member per community day.** Its points count toward stardust, the leaderboard and the streak. "Practise another level" is unscored (confirm, §11).
- A streak continues if a scored set is completed on consecutive community days; missing a day resets the bracelet (confirm grace rules, §11).
- Questions are served one at a time by the server; the correct answer is returned only after the member answers; the server checks elapsed time.
- Daily sets: same 5 questions per level for everyone that day (fair leaderboard). Sets come from the admin schedule (§7.4); if a day has no scheduled set, the system auto-draws 5 published questions of that difficulty not used in the last 30 days.
- **Stardust** (scored set only): +3 for completing it, +2 per correct answer (§5.6). Practice sets earn none.
- **Streaks**: the BORAHAE bracelet counts consecutive days with a completed scored set. This is separate from the check-in streak (Scope 1), which counts daily "Raise my lightstick" check-ins and pays the 3- and 7-day Stardust bonuses.
- Badges: **Streak Starter** (7-day bracelet), **Golden ARMY** (perfect hard set).

### 7.4 Admin › Trivia (new screens)

**Question bank** (`/admin/trivia/questions`)
- List with search and filters (difficulty, category, status, "never used"), showing question text, difficulty, category, times used, % answered correctly.
- **Create/edit question**: question text (≤ 160 chars), 4 answer options, mark the correct one, explanation (≤ 240 chars, shown after answering), difficulty (ARMY in training / Purple Ocean / Golden ARMY), category (from Scope 1), status (Draft / Published / Archived).
- **Preview**: shows the question exactly as the member play screen renders it, including the locked "✓ CORRECT" state and explanation.
- Archive instead of delete once a question has been used, so past results stay intact.
- Bulk import from CSV (question, A–D, correct letter, explanation, difficulty, category), to load the launch bank quickly.
- **Phone**: list as cards; the editor is a single-column form.

**Daily quizzes** (`/admin/trivia/schedule`)
- Calendar/list of upcoming days × 3 difficulties. Each cell shows Scheduled (5 questions chosen), Auto (will auto-draw), or Live/Closed for today and past days.
- Schedule a day: pick 5 published questions per difficulty manually, or "Auto-fill" then swap individual questions. Warn if a question was used in the last 30 days.
- Preview the day's set as a member would see it.
- **Pause** today's quiz: members see "Back soon", no new attempts start, and anyone mid-set can finish. **Archive** past sets (hidden from history views, data kept).
- A scheduled day's set locks once that day starts.

### 7.5 Data model
`trivia_questions` (difficulty, category_id, text, options[4], answer_index, explanation, status) · `trivia_daily_sets` (community_day, difficulty, question_ids[5], status, source = scheduled | auto) · `trivia_attempts` (member, community_day, difficulty, scored, score, correct, stardust_awarded) · `trivia_answers` (attempt, question, picked, ms_elapsed) · `streaks` (member, kind = trivia | checkin, current, best, last_day).

### 7.6 Acceptance criteria
- Refreshing mid-question doesn't reset the timer or allow a second scored attempt.
- Leaderboard, streak and Stardust update within seconds of finishing.
- Answer indexes and explanations are never sent to the browser before the member answers that question.
- Launch bank of at least 30 published questions per difficulty (the design includes 15 sample questions, which go into the seed).

---

## 8. Scope 4 — Sealed Polls

### 8.1 Objective
Let admins put fan-project decisions to a vote where members cast one private, sealed ballot and only admins see totals.

### 8.2 Member experience (`/polls`)
- Header "THE BALLOT — the admins asked. your light decides." + sealed-ballot explainer.
- **Envelopes**: list of open ballots (Ballot 01…, title, "CLOSES 2 DAYS" or "SEALED ✦" once voted).
- "Signed as" nickname. *Design lets you edit the nickname here; recommend linking to Profile instead so nickname changes go through the same uniqueness rules.*
- **Mission · Purple Ocean**: progress across open ballots (mini lightsticks); sealing all earns the **Purple Ocean** badge.
- **Ballot paper**: "BALLOT 01 · RAISED BY PURPLE CAPTAIN · CLOSES IN 2 DAYS", title, description, options A–D (label + sub-label), "SIGNED: NICK · ONE VOTE PER BALLOT", cast button "Mark a box first" → "Light it up · seal my vote".
- **Sealed state**: "Sealed and sent, MoonChild_7", explanation, "Next ballot →" / "All ballots sealed", "Go to Song Wars".
- Closed polls with an announced winner show the announcement (members still never see totals unless the admin chooses to announce them).
- **Phone**: envelopes as a horizontal row of cards above the ballot; sticky "seal my vote" bar.

### 8.3 Admin › Polls (`/admin/polls`)
- **Raise a new topic**: question, short description, 2–6 answer options (+ Add option), voting closes (date/time), note "Results are sealed by default", "Publish topic to members", validation ("Add a question and at least two options").
- **Results** (per topic tab): status (open/closed · sealed from members), title, Close/Reopen voting, Export CSV, Announce winner; KPIs (votes cast, leading answer, closes); bar per option with % and count (leader highlighted); "Recent voters · nicknames only" table (nickname, planet, time).
- Polls close automatically at their close time.
- **Scheduling & lifecycle** (§4.8): a topic can be saved as Draft, given an "Opens at" time (Scheduled), published now, paused (members see "Back soon", no new votes), closed, or archived (leaves the member Polls page, totals kept for admins). Optional category.
- **Preview** shows the member ballot paper before publishing.
- **Phone**: form and results stack; tabs as horizontal scroll; voters table as a list.
- **Stardust**: +2 to the member the first time they seal each poll (§5.6). The colour-of-the-week vote earns none.

### 8.4 Weekly universe colour (Home)
The Home screen's "Sync next week's colour" (Lavender, Electric blue, Soft rose, Warm ivory, Moon silver) is a special recurring poll: members vote, the winner tints the shared universe the following week and awards **Universe Painter** to members who picked the winner. Built on the same poll engine; rendered in Scope 5.

### 8.5 Data model
`polls` (title, description, category_id, created_by, opens_at, closes_at, status per §4.8, kind = standard | colour_of_week, announced_option) · `poll_options` · `poll_votes` (poll, member, option; unique per poll+member; never readable by non-admins).

### 8.6 Acceptance criteria
- A member can't vote twice on the same ballot (including by double-tapping or racing requests).
- No member-facing API response contains option counts for a sealed poll.
- CSV export contains option totals and the voter list (nicknames, timestamps) but no per-voter choice.

---

## 9. Scope 5 — Home, Profile & Fan Zone

### 9.1 Objective
The personal and social layer that ties every feature together and shows members their progress.

### 9.2 Home (`/home`, signed-in landing)
- Marquee of live community news (current Song Wars round, trivia reset time, "152 ARMY in the universe tonight", colour vote).
- Hero greeting ("WELCOME BACK, ARMY — MON 30.11 / MoonChild_7, the universe has been a little quiet without you."), chips: check-in streak, bias, wrecker, level (e.g. "💜 PURPLE HEART" instead of "LV 12").
- Photocard in toploader with "Raise my lightstick" → **daily check-in** (+5, §5.6) and adds your light to the shared universe. Once raised, the button reads "Your light is in the universe" for the rest of the day.
- **Daily Stardust progress** (new, §9.6) sits directly under the hero.
- **The universe tonight**: star field with one light per member active today (count = daily active members; your light marked "YOU"), tinted by the colour of the week; colour vote (Scope 4 engine).
- **Today's lineup** (3 cards): Song Wars live match ticket (round, match no., closes in), Trivia (played/not played, bracelet), Ballots (open count, sample question, "Results sealed").
- **While you were away**: community feed from `activity_events` (match results, milestones, new polls, new members).
- **This week's trivia podium**: top 3 + "Full leaderboard →".
- **Phone**: single column, lineup cards as a vertical stack or horizontal snap carousel, podium kept as 3 columns.

### 9.3 Profile / "Your ARMY identity" (`/me`)
- Header "ARMY ID · No. 0147 · 💜 PURPLE HEART — Your photocard".
- **Your ARMY journey** (new): the 6 levels as a path (01 🌱 New ARMY … 06 ✨ Universe Legend), with lifetime Stardust ranges, the member's position, and what each level unlocks (§5.6). Unlocked levels are filled; future ones are dashed, matching the design's locked-item style.
- Photocard shows the **ARMY Star frame** once unlocked (toggle in the studio), and the Universe Legend badge + animation at level 6.
- Photocard preview with stickers; "Save my card" → "SAVED · NOW SHINING IN THE UNIVERSE".
- **Studio**
  1. Deco your toploader — toggle stickers: Washi tape, ♥ Heart, BORAHAE, ✦ Star, Planet, "7" badge.
  2. Lightstick orb — Lavender, Rose, Blue, Ivory, White, Moon silver (locked: reach 💜 Purple Heart).
  3. Charm — Sparkle, Heart, Star, Moon (locked: 30-day trivia bracelet).
  4. Effect & card — Orbit ring, Halo (locked: 7-day trivia bracelet), Cosmic effect (locked: reach 🪐 Cosmic ARMY), Holo foil card toggle, ARMY Star frame (locked: reach 🌟 ARMY Star).
  5. Bias & bias wrecker — PC 01–07 member cards.
- Locked items show the unlock condition and are disabled.
- **Your ARMY so far** stats: Song Wars votes (+ most-picked song), Trivia accuracy (+ strongest era), Borahae sent (+ percentile), Polls voted.
- **Charm bracelet** (badges, x/8): New Recruit, Purple Ocean, OT7 Keeper, Borahae Bringer (100 sent), Song Warrior (50 votes, with progress), Streak Starter (7 days, with progress), Golden ARMY, Universe Painter.
- **Ticket stubs**: chronological activity history.
- Account settings (not in design, needed): change nickname, email, password, planet; delete account.
- Completing the profile (nickname, planet, bias, wrecker, card saved once) awards **+15 Stardust** one time, with a small "Profile complete" checklist shown until it's done.
- **Phone**: card preview pinned at top and shrinks on scroll; studio sections as tabs/accordion; stats 2×2; badges 2–3 per row.

### 9.4 Fan Zone (landing page section; also linked for members)
- **Light up OT7**: 7 tappable stars on a dashed constellation, counter "x / 7 STARS", message "OT7, complete. Borahae." Completing it the first time (signed in) awards **OT7 Keeper**.
- **Send a Borahae**: heart button with floating-heart animation and a counter "SENT BY YOU". Signed-in sends are saved (rate-limited, e.g. max 1 per second, daily cap TBD) and count toward **Borahae Bringer**; visitors' sends are local only.
- **Phone**: constellation scales to width (§4.1).

### 9.5 Admin › Schedule (new screen, `/admin/schedule`)
One calendar of every scheduled challenge so admins can spot gaps and clashes:
- Week and month views (agenda list on phones) showing daily quizzes (per difficulty, Scheduled vs Auto), Song Wars rounds (open → close windows), and polls (opens → closes), colour-coded by type with status per §4.8.
- Flags: days with no scheduled quiz (will auto-draw), overlapping Song Wars tournaments, polls closing on the same day.
- Each item links to its own editor (Scope 2, 3 or 4). Creating and editing happens there, not on this page.

### 9.6 Daily Stardust progress (new)
A small widget that shows members how today is going and how close they are to their next level.

- **Where**: under the hero on Home (full version); a compact progress ring around the Stardust pill in the header on every member page (tap opens the full version as a bottom sheet on phones).
- **Content**:
  - Current level (emoji + name) and a progress bar to the next level: "💜 Purple Heart · 212 / 300 to 🌟 ARMY Star · 88 to go".
  - Today's earnings: "+10 today".
  - **Today's checklist** of what can still earn Stardust, each with its value and a tick when done: Raise your lightstick (+5) · Daily trivia (+3, +2 per correct) · Open ballots (+2 each, shows count) · Song Wars round vote (+2) · Streak bonus if today would hit day 3 or 7 (+3 / +5). Each item links to where you do it.
  - A one-line nudge based on what's left, e.g. "Finish today's trivia to get up to +13 more."
  - At Universe Legend, the bar becomes a lifetime total ("1,042 lifetime Stardust") with no next level.
- **Visual**: same scrapbook style as the lineup cards; progress bar uses the lavender glow; ticks use the bead style from the bracelet.
- **Rules**: reads from the ledger, so it's always consistent with the header balance. Resets at the community day boundary (§4.3).
- **Phone**: full width under the hero; checklist items are full-width rows with 44 px targets.

### 9.7 Acceptance criteria
- Home loads with real data from Scopes 2–4 in ≤ 3 s on 4G.
- Unlocks are enforced on the server (a locked orb, effect or frame can't be saved via the API).
- Every activity type from Scopes 1–4 appears correctly in ticket stubs and the Home feed.
- After any Stardust-earning action, the Daily Stardust progress widget and header pill reflect it without a full page reload.
- The admin schedule shows every scheduled quiz, round and poll for the next 30 days.

---

## 10. Success metrics

| Metric | Target (90 days after launch) |
|---|---|
| Sign-up completion (landing → ARMY ID created) | ≥ 35% of visitors who start the form |
| Day-7 retention | ≥ 30% |
| Daily trivia participation | ≥ 40% of weekly active members |
| Song Wars round turnout | ≥ 50% of weekly active members vote in each round |
| Poll participation | ≥ 60% of weekly active members seal each ballot |
| Mobile share of sessions | Track (expected > 85%) |
| Core Web Vitals on mobile | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 |

---

## 11. Open questions

**Resolved in v0.2:** stack (Next.js + Supabase), no native app, no notifications, Stardust reward values, level thresholds and unlocks, admin content responsibilities.

1. **Hosting/domain**: Vercel is the natural fit for Next.js — confirm, and the domain.
2. **Sign-up gate**: must the "Quick ARMY check" be answered correctly to create an account?
3. **Log-in options**: email + password only (as designed), or also Google / magic link?
4. **Song Wars Stardust**: +2 once per round voted (assumed), or +2 per match?
5. **Streak bonuses**: pay again every time a streak reaches day 3 and day 7 (assumed once per streak), or repeat every 7 days (days 10, 14…)?
6. **Check-in**: is tapping "Raise my lightstick" the check-in (assumed), or should simply opening the site while signed in count?
7. **Trivia**: is "Practise another level" unscored (assumed)? Any streak grace (e.g. one missed day)? Community day resets at midnight WAT (assumed)?
8. **Song Wars ties**: higher seed advances, or admin decides?
9. **Announce winner** (polls): where does the announcement appear — Home feed, marquee, a banner on Polls?
10. **Planets**: the sign-up list has 6 planets; the admin voter table shows "Aurora" too. Final list?
11. **Admin onboarding**: how are admins created (manual flag in Supabase assumed for v1)?
12. **Level assets**: who designs the Rising ARMY badge, ARMY Star frame, Cosmic ARMY effect, Universe Legend badge/animation, and level-up moment?
13. **Content**: who supplies the trivia bank and tournament song lists at launch?

---

## 12. Out of scope / later
Admin Members management & moderation · native apps · notifications (email, push, in-app) · multiple languages · social sharing images of photocards · public member profile pages · spending Stardust (a shop) — v1 Stardust only drives levels.
