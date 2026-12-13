# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**doug.is** — Doug Rogers' personal website: public marketing/content sections, a Supabase-backed blog under `/writing` (formerly `/thinking`; old URLs 301 via `next.config.js`), a set of "building" project showcases (notably the MVP-as-a-Service landing at `/building/mvps`; old `/building/mvp` URLs 301 via `next.config.js`), and a gated admin CMS at `/admin`. Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + Supabase, deployed on Vercel.

## Operating rules (non-negotiable)

These override convenience, momentum, and any urge to "just keep going."

1. **No silent failures. Ever.** Never swallow an error, paper over a failing test, mock around a real problem, or report success when something didn't actually work. If something failed, say so plainly with the actual output — a failing test, a skipped step, an empty result, a fallback that kicked in. The existing `try/catch … return []` patterns in the data layer are deliberate runtime resilience; that is *not* license to hide failures from the developer during a task.
2. **When unsure, halt and surface — don't guess.** If you're confused, missing context, even slightly unsure, or you hit a contradiction (between the request and the code, between two files, between docs and reality), stop and raise it instead of picking a plausible-looking path and proceeding. Surfacing a question early is always cheaper than undoing a wrong assumption.
3. **Keep documentation current — spending tokens on it is welcome.** Stale docs are worse than no docs. When code changes invalidate something in this file, the README, or `.cursor/rules/*.mdc`, update the docs in the same breath. Don't economize on the read-and-verify work needed to keep them accurate; the owner explicitly prefers the token cost over drift.

## Writing (prose) rules

These govern prose (blog posts, docs, PR text, messages). Never touch code or technical terms; swap in everyday words only where precision survives. From Orwell, "Politics and the English Language" (1946):

1. Never use a metaphor, simile or other figure of speech which you are used to seeing in print.
2. Never use a long word where a short one will do.
3. If it is possible to cut a word out, always cut it out.
4. Never use the passive where you can use the active.
5. Never use a foreign phrase, a scientific word or a jargon word if you can think of an everyday English equivalent.
6. Break any of these rules sooner than say anything outright barbarous.

Review every prose output against these rules before delivering. For the specific tics that make writing sound AI-generated (inflated vocabulary, negative parallelism, rule-of-three padding, trailing `-ing` clauses, em-dash overuse), also check it against `docs/writing-style.md` before delivering.

## Commands

```bash
./start.sh                 # Start dev server — ALWAYS use this, never `npm run dev` directly.
                           # Cleans .next, frees port 3000, sets memory flags, runs next dev --turbopack.
npm run build              # Production build
npm run lint               # next lint
npm test                   # Jest (runs with coverage; jest.config.ts uses next/jest)
npm run test:watch         # Watch mode (preferred during development)
npm run test:coverage      # Coverage report -> coverage/lcov-report/index.html

# Run a single test file or pattern:
npm test -- src/components/__tests__/StatusMessage.test.tsx
npm test -- --testNamePattern="Metadata"

# Local Supabase (Docker): API :54331, DB :54332, Studio :54333 (see supabase/config.toml).
# NOT the Supabase defaults (5432x) — those belong to other local projects on this machine.
supabase start | stop | status

npm run stuff:shots                 # Capture /building/stuff card thumbnails into
                                    # public/images/stuff/*.png. Needs a running dev server
                                    # (./start.sh) and Playwright's chromium
                                    # (`npx playwright install chromium` once). Pass slugs to
                                    # redo just those; --base-url=... to point elsewhere.

node scripts/backup-data.js         # Pull production posts + migraine_triggers to backups/*.csv.
                                    # Requires SUPABASE_SERVICE_ROLE_KEY (anon can't see drafts).
                                    # Verifies row counts; exits non-zero rather than writing a
                                    # partial backup. --allow-anon opts into published-only.
./scripts/reset-local-supabase.sh   # Full local rebuild: containers + migrations + CSV import.
                                    # DESTRUCTIVE: drops all doug-is containers and volumes, then
                                    # TRUNCATEs posts/migraine_triggers before loading the newest
                                    # CSV in backups/. Scoped to project-id doug-is only.
```

- Dev runs on **port 3000**; the conventional dev URL is **`local.doug.is:3000`** (not `localhost`).
- There is **no typecheck npm script**; run `npx tsc --noEmit` directly. Note several *test files* currently have pre-existing TS errors (mock `User` shape, `NODE_ENV` reassignment) — production source is clean.

## Architecture

### Route groups (App Router)
URLs are assembled from two sibling trees under `src/app/`:
- **`(site)/<section>/page.tsx`** holds the actual page **content** for the main sections (`/advising`, `/automating`, `/building`, `/connecting`, `/hustling`, `/investing`, `/writing`). The `(site)` group does not appear in the URL.
- **Children** of a section live *outside* the group as regular segments — e.g. `/building/mvps` is `building/mvps/page.tsx`, and blog posts resolve at `writing/about/[category]/[slug]/page.tsx`. Children inherit a regular folder's `layout.tsx` if one exists (e.g. `building/goose-chase/layout.tsx`, `building/mvps/layout.tsx`).
- Other top-level groups: `(migraine-free)` (a standalone micro-app) and `admin/` (CMS, not in a group).

**Metadata goes through one helper and must sit in a file that wraps the page.** Every public page builds its metadata with `pageMetadata({ trail, description, path, image? })` from `src/lib/metadata.ts` (posts and categories via `src/lib/writing-metadata.ts`). The root layout owns the title format with its `"doug.is / %s"` template, built from the same constants (`SITE_NAME`, `TITLE_SEPARATOR`); the helper writes the matching og:title, Twitter tags, and canonical. Never hand-write a title string. Layouts nest by **folder**, not by URL, so a regular-folder `<section>/layout.tsx` never wraps `(site)/<section>/page.tsx`: export section metadata from `(site)/<section>/page.tsx` (`export { metadata } from "./metadata"`), or from a `(site)/<section>/layout.tsx` when the page is a client component (as `/investing` does). `e2e-tests/page-titles.spec.ts` checks every public page's rendered title, og:title, canonical, og:url, and that og:image loads; add new public pages to it.

### Supabase data layer (`src/lib/supabase/`) — the important part
This is a **multi-client, security-tiered** setup. Pick the client by context:

- **`environment.ts`** — the auto-switching brain. `detectEnvironment()` + `getDatabaseConfig()` choose **local** Supabase (`*_LOCAL` env vars) in dev and **production** Supabase otherwise. All clients read their URL/keys from here.
- **`client.ts`** — browser client (`createBrowserClient`, anon key). Use in client components. Also has `uploadImage`, `getClientUser`, `signOut`.
- **`server.ts`** — server clients: `createClient()` (cookie-aware SSR, anon key), `createServiceRoleClient()` (full access, **server only**), `createStaticClient()` (no cookies, for static gen / `unstable_cache`). Also auth helpers `getUser()`, `isAdmin()`, `requireAdmin()`.
- **`data.ts`** — primary **server-side read** layer for Server Components: `getPosts`, `getPublishedPosts`, `getPostsStatic`, `getPostBySlug`, `getPostBySlugAndCategory`.
- **`serverClient.ts`** — admin/server-component data ops: `createAdminClient`, `adminGetPostById`, contact-submission reads.
- **`clientData.ts`** — client-side read helpers (uses the browser client).
- **`middleware.ts`** — `updateSession()` for token refresh only.

**Security model:** reads use the anon key; **all mutations go through Server Actions in `src/lib/actions/`** (`postActions.ts`, `contactActions.ts`) using a service-role/server client. Never use the service-role key in client components.

**Caching/revalidation:** `getPublishedPosts` (and peers) wrap queries in `unstable_cache` tagged `"posts"`. After an admin saves a post, the mutation calls `revalidateTag("posts")` to refresh the public site. Keep this contract intact when touching post reads/writes.

### Auth & middleware
- Root `src/middleware.ts` does **token refresh only** (official Supabase SSR pattern). **Authorization is NOT in middleware.**
- **Admin gating: the group layout plus a check in every page.** Every gated admin page lives in the `src/app/admin/(protected)/` route group, and its layout calls `requireAdminPage()` (`(protected)/require-admin.ts`: `getUser()` + `isAdmin()`, redirect to `/admin/login`). **The layout alone is not enough:** on an RSC navigation request Next skips any layout the client's `Next-Router-State-Tree` header says is already mounted, and a client can forge that header. So every page, and every `generateMetadata` that reads data, must call `requireAdminPage()` itself, outside any `try` (redirect works by throwing). `e2e-tests/admin-gate-rsc.spec.ts` sends that forged request. The only public admin page, `login`, sits outside the group. A new admin page goes inside `(protected)/` and calls `requireAdminPage()`. Never gate on a request header such as `x-pathname`: clients can send any header, and the old gate only held because Next copies middleware response headers onto the request. `e2e-tests/admin-gate.spec.ts` asserts anonymous requests (with spoofed headers) can't reach admin pages; run it with `npx playwright test e2e-tests/admin-gate.spec.ts --project=chromium` against a running `./start.sh`.
- **There is no public signup.** Admin accounts are created in the Supabase dashboard. Don't add a register page or a `signUp` call; RLS currently trusts any signed-in user, so open signup would hand out write access.
- **Every Server Action checks auth itself.** Anyone with an action's ID can POST to it directly, and Next runs the action before the page's layout redirect, so the `(protected)` gate does not cover actions. Call `isAdmin()` at the top of any action that reads or writes private data. `e2e-tests/publish-action-auth.spec.ts` shows how to call an action anonymously; copy it when adding one. Local service-role writes need the grants in `supabase/migrations/20261024000000_grant_service_role.sql` (`supabase migration up --local`).
- `src/lib/auth/` is a separate auth module (`supabase-server.ts`, `simple-auth-server.ts`, `api-key.ts`). Roles live in the `user_roles` table (`admin`/`editor`/`viewer`).
- **RLS is admin-only** (`supabase/migrations/20261025000000_rls_admin_only.sql`). The anon key is public, so the policies are the real boundary. Anonymous users can read live published posts (`published_at <= now()`) and migraine triggers, and insert a contact message. A signed-in user gets nothing more unless `public.is_admin()` is true, meaning they have a `user_roles` row with role `admin`. Only the service role can write `user_roles`. Grant admin in the Supabase SQL editor: `insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = '<address>' on conflict do nothing;`. Never add a policy `USING (true)` for `authenticated`. `e2e-tests/rls-admin-only.spec.ts` checks anon, non-admin and admin access against local Supabase. The app's email allowlists (`ADMIN_EMAILS` etc.) still gate pages and routes; the database gate is separate.

### Other notable pieces
- **Standalone "stuff" hosting** (`/building/stuff`) — a drop-in host for self-contained one-off HTML pages (interactive charts, experiments). **The whole process is runtime code, not a skill/hook**: to publish one, drop a complete `.html` document into `src/content/stuff/<name>.html`, run `npm run stuff:shots` to capture its card thumbnail, and deploy — live at `/building/stuff/<name>`. The screenshot is the **only** per-file step; everything else is derived from the document. The static route handler `src/app/building/stuff/[name]/route.ts` serves each file **as-is** (its own `<html>`/`<head>`/`<style>` — no site layout/CSS, so no collisions) and runs it through `decorateThing()` in `src/lib/stuff.ts`, which derives everything from the document itself and injects: a self-scoped `.dougis-stuff-nav` bar (back-links + Copy/Twitter/Bluesky/LinkedIn share buttons, inheriting the page's colors) and auto-generated OpenGraph/Twitter social meta (skipped if the file declares its own `og:title`). `src/app/building/stuff/[name]/og/route.tsx` renders a branded 1200×630 OG card from the `<title>` via `next/og` `ImageResponse`. The index at `src/app/building/stuff/page.tsx` auto-lists every file (parsed `<title>`/meta description) as a screenshot card, and the same tiles appear in the **Stuff** section on `/building` (`src/app/(site)/building/StuffSection.tsx`, capped at `STUFF_PREVIEW_COUNT`). Thumbnails are committed PNGs in `public/images/stuff/<name>.png`, captured by `scripts/capture-stuff-shots.mjs` against a running dev server — Vercel's build container has no browser, so they can't be generated during `next build`. A missing one is **not** silent: `listThings()` warns per page at build time and the card falls back to that page's generated OG card. Files live outside `public/` on purpose (no raw nav-less URL); the page, share/meta, and OG image are all build-time static (`generateStaticParams` + `dynamicParams = false`), so a new file appears only after a redeploy. To change the nav/share/card style for ALL pages, edit `stuff.ts` once. Most stuff pages are hand-written HTML; `pardon-my-cheese.html` ("Pardon My Cheese"; it was `cheese-popularity-yellowness` until December 2026, and `next.config.js` 301s the old URL) is **generated** by `scripts/pardon-my-cheese/build.js` — edit its files there, not the HTML. Rebuilding needs Python 3 with `colour-science` as well as Node (see that folder's README, which also holds the parked hot-or-not voting idea).
- **Interactive homepage terminal** — the hero terminal (`src/components/TerminalText.tsx`) auto-types its intro, then accepts real input (discovery — no visible hint beyond the blinking prompt). Command logic is a pure module, `src/lib/terminal/commands.ts`: `help`/`ls`/`open <section>`/`cat <file>`/`clear` are the listed commands (plus ↑ history and Tab completion); a set of easter eggs (`do a barrel roll`, `sudo hire doug`, `git log`, `vim`, `fortune`, …) is deliberately unlisted in `help` — keep it that way. Navigation goes through `next/navigation` `router.push`. The barrel roll animates a `barrel-roll` class on `<body>` (keyframes in `globals.css`, neutralized under `prefers-reduced-motion`).
- **AI automation landing** (`/automating`, `src/app/(site)/automating/`) — a server page plus two client pieces: `CostCalculator.tsx` (visitor's hours × people × rate → yearly cost and payback) and `AutomationLeadForm.tsx`, which POSTs to `/api/automation-lead` (saves to `contact_messages` with subject `[Automation Lead] …`, then Telegram) and then shows the Cal.com `afxjzs/automation-discovery-call` embed. The Cal loader is shared with the MVP page in `src/lib/cal-embed.ts`. E2E: `npx playwright test e2e-tests/automating.spec.ts --project=chromium` against a running `./start.sh`.
- **Lead capture** (`src/lib/leads.ts`) — shared by `/api/mvp-lead` and `/api/automation-lead`: `saveLead()` writes to `contact_messages` through the environment-aware service-role client (local Supabase in dev), and a failed save makes the route return 500, never a fake success. `notifyTelegram()` sends plain text (Markdown parse mode let a stray `*` or `_` get the message rejected); if Telegram is missing or fails, the lead is kept and the failure is logged as an error.
- **Contact and feedback forms** (`src/components/ContactForm.tsx`) — one component behind `/connecting`, `/building/hopping-list/feedback`, and `/migraine-free/feedback`. It submits through the `submitContactForm` Server Action (`src/lib/actions/contactActions.ts`), which saves to `contact_messages` and then calls `notifyTelegram()`, the same as the lead routes. No alert is sent for a message that failed to save. `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are set in Vercel for Production only, so preview deploys log "Telegram not configured" and send nothing. `/api/contact` and `/api/connecting` have no callers in the app.
- **Click-to-enlarge images** (`src/components/ZoomableImage.tsx`) — a drop-in for `next/image` (same props) that opens the original file full size in an overlay; closes on Escape/close button/any click and returns focus. The overlay is portaled to `<body>` because page content sits in a `z-0` stacking context (`MainSiteLayout.tsx`) that would otherwise keep it under the header. Used on `/building/stream-sniffer`.
- **MVP A/B variants** (`src/lib/mvp-variants/`) drive `/building/mvps/[variant]` — variant content/config objects, not separate pages.
- **Motion system**: `src/app/globals.css` defines `--ease-*` / `--dur-*` tokens, a `prefers-reduced-motion` baseline, and keyframes (`hero-stagger`, `terminal-blink`). Button/card transitions are wired to these tokens and gated behind `@media (hover: hover)`. Prefer these tokens over ad-hoc `transition: all`.
- **Database schema** in `supabase/migrations/` (single base schema file + incremental migrations). Tables: `posts`, `contact_messages`, `user_roles`. Generated DB types in `src/lib/types/supabase.ts`.

## Conventions

- **Tailwind CSS v4 only** — CSS-first config in `globals.css`. Do not use v3 patterns (no `tailwind.config` theme extension idioms). See `.cursor/rules/tailwind4.mdc`.
- **TDD is the expected workflow** for features and bug fixes (red → green → refactor). Tests are colocated in `__tests__/` dirs; use the helpers in `src/lib/test-utils.tsx` (`setupSupabaseMock()`, custom `render`). A test that "passes" but logs errors in the output is not considered passing.
- **Favor Server Components**; reach for `'use client'` only for genuine interactivity. Await async runtime APIs (`cookies()`, `headers()`) and `params`/`searchParams` (Next 15).
- **Metadata**: use `pageMetadata()` (see Route groups above); admin pages are `noindex`. Titles: home `"doug.is | Engineer, Advisor, Investor"`, sections `"doug.is / Advising"`, pages inside a section `"doug.is / building / Oil Price Ticker"`, posts `"doug.is / writing / Post Title"`. See `.cursor/rules/metadata.mdc`.
- **Git**: work on feature branches. Merges to `main` require explicit owner approval, and pushing `main`/deploying is the owner's call (a push to `main` triggers Vercel deploy).

## Known rough edges (don't replicate; consolidate when touched)
- Three diverging `Post` interfaces exist (`data.ts`, `clientData.ts`, `serverClient.ts`) — they disagree on nullability. Prefer the generated `Database` types and unify rather than adding a fourth.
- Two blog URL shapes coexist: `/writing/about/[category]/[slug]` (canonical, used by the homepage) and `/writing/[primary-category]/[slug]` (legacy). All `/thinking/*` URLs 301 to their `/writing/*` twins.
- `src/app` contains scratch/experiment routes (`home-1`…`home-11`, `redesign`, `supatest`, `debugging`, etc.) that are not part of the real site.

> Deeper background lives in `.cursor/rules/*.mdc` (nextjs, supabase, testing, tailwind4, metadata). Treat them as reference, but verify against the actual code — some describe an earlier `publicClient.ts`/`serverClient.ts` two-file model that has since evolved into the layout documented above.
