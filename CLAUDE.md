# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working rules

- **The issue is the spec.** When working from an issue, its acceptance
  criteria are the checklist: every box must be met and verified before the
  PR. If a criterion is unclear or impossible, ask on the issue instead of
  guessing. Stay inside "Out of scope".
- **Vibe mode: build it, test it, ship it.** When a change the user asked for is
  done, deploy it without asking: `npm test --prefix backend` (and
  `npm run build --prefix frontend` if the frontend changed), commit, push the
  branch, open the PR, merge it at once with `gh pr merge <nr> --squash`
  without waiting for the GitHub checks, and pull `main` locally. The full
  tests run on `main` every night (`.github/workflows/tests.yml`); fix a red
  night before new work. Merging to `main` puts it live through Vercel. Then say in a line or
  two what is live.
  - Stop and tell the user if a local test or build fails or there is a conflict;
    never merge past it.
  - "ikke deploy": stop at the pushed branch and show how to look at it.
  - "angre": revert the last deploy in a new PR and ship it the same way.
- **Ask before shipping anything risky:** the database, login or who can see
  what, secrets, deleting data, anything that costs money, and changes to these
  rules or `.claude/`. Run the QA agent (`toolkit:qa`, from the toolkit plugin)
  on these, fix what it finds until it reports PASS, and merge only after the
  user says yes. If in doubt, treat it as risky.
- QA is not needed for other changes. Write "Not run (vibe mode)" in "QA
  findings" in the PR template, or paste the report when it was run.
- **UI work follows the `design-rules` skill** (`.claude/skills/design-rules/`),
  which loads for files in `frontend/src/` and `design/`. Run the
  design reviewer (`toolkit:design-reviewer`) only when the user asks for it,
  and paste its report into "Design review" in the PR.
- Issues come from the forms in `.github/ISSUE_TEMPLATE/` (Feature, Bug,
  Chore). Labels: `agent-ready` (complete enough to start), `needs-clarification`
  (ask on the issue first), `ui` (changes how the app looks).
- **Everything written is in English:** code, comments, commit messages, branch
  names, issues, PRs and docs. Exceptions: text shown to the user (goes through
  i18n, in both languages; the Signal K plugin's own messages are Norwegian only)
  and `docs/signalk-oppsett.md`, the guide Tron follows on board. Conversation with Tron is in Norwegian.
- **Never push to `main`.** Work on a branch and open a PR. GitHub doesn't
  enforce this here (no branch protection on the free plan), so it is up to us.
- **Auto-commit.** Commit your own changes automatically whenever a piece of
  work is done and verified (tests pass / it runs) — don't wait to be asked.
  Commit message: a short summary line in English (max ~60 characters,
  imperative, e.g. "Add the sensor page"), a blank line, then 1–3 bullet
  lines on what changed and why. Commit small and often. If we are on `main`,
  create a branch first (never commit to `main`). Pushing the branch is fine;
  merging follows the vibe mode rules above. Never commit secrets
  or `.env` files.

## Project boundary

Two Claude projects have this repository connected. Tron decided this split so
that two threads don't change the same app without knowing about each other:

- **web prosjekt** makes every code change in `poor-sophie` and
  `toolkit`, including `/monitor` and the Signal K plugin in `boat/`.
- **Båt prosjekt** owns what is mounted or runs on board, including the software
  on the Raspberry Pi. It says what the boat needs from the app, but does not
  change the code here.

If you are working in Båt prosjekt and the boat needs a code change, don't make
it: describe the need so it can be done in web prosjekt.

## Commands

```bash
# Install all deps
npm install && npm install --prefix frontend && npm install --prefix backend

# Run both dev servers (frontend :5173, backend :3001)
npm run dev

# Frontend only
npm run dev --prefix frontend

# Backend only
npm run dev --prefix backend

# Backend tests (offline, fake THREDDS server)
npm test --prefix backend

# Apply DB schema
psql $DATABASE_URL -f backend/db/schema.sql
```

## Architecture

**Monorepo** — `frontend/` and `backend/` are independent Node packages with a root `package.json` that runs them together via `concurrently`.

### Auth flow
1. Browser hits `/api/auth/google` → Passport.js redirects to Google
2. Google returns to `/api/auth/google/callback` → Passport verifies → JWT issued as httpOnly cookie (`token`, 30-day expiry)
3. All protected API routes use `backend/src/middleware/auth.js` which verifies the JWT cookie
4. Frontend `AuthContext` bootstraps by calling `GET /api/auth/me` on mount; loading state gates all protected routes via `ProtectedRoute`

### Frontend routing
- `/` — public front page for Poor Sophie (`pages/Home.jsx`): a sailboat (`components/brand/SailboatScene.jsx`) and three links: Mine båter (`/dashboard`), Om bord (`/saildash`) and Kvalmescore (`/kvalmeindeks`). No feature list or cards. Not the `.kv` look. A query with `r=` (a share link from before the index moved) redirects to `/kvalmeindeks` with the query kept.
- `/kvalmeindeks` — everything about seasickness and trip planning (`pages/Landing.jsx`), open to anyone. Signed in with a boat it skips the introduction and adds your own boats in the boat picker (scored through `/api/boats/:id/passage/…`), your saved passages and their alerts; `?boat=<id>&trip=<id>` picks a boat and opens a passage. `/boats/:id/passage` (behind login) redirects there, because alerts still link to it. For visitors it calls `POST /api/passage/score` and `/window` (no auth, IP rate-limited in `routes/publicPassage.js`). First visit with no saved route opens a scored example (`EXAMPLE_TRIP`, Tananger → Skudeneshavn). Its footer links back to `/`. It has its own look on top of the colour tokens — Schibsted Grotesk, plain labels, the tilting band scale (`components/landing/HeelScale.jsx`) as hero — all scoped under `.kv` in `pages/landing.css`; don't let it leak into the app.
- `/login` — public, redirects to `/dashboard` if already authed
- `/boats/public/:id` — public shareable boat view (no auth required)
- `/saildash` — what comes from on board (`pages/Saildash.jsx`): the frame with tabs around the next two; the address itself opens `/monitor`
- `/monitor` — the sensor readings of your own boat at a short address (`pages/Monitor.jsx` renders `Sensors` with `MonitorReadings`); `/skjerm` — the chart-table screens. Both behind login
- Everything else — wrapped in `ProtectedRoute` → `NavLayout` (Navbar + `<Outlet>`)

### Key conventions
- API client lives in `frontend/src/api/client.js` (axios, `withCredentials: true`, baseURL `/api`)
- Vite proxies `/api/*` → `localhost:3001` in dev — no CORS issues locally
- i18n translations are in `frontend/src/i18n/en.js` and `no.js`; language persisted in `localStorage` and synced to `users.language` in DB via `PUT /api/users/language`
- Text the backend sends to users (seeded maintenance task names, push notifications) lives in `backend/src/i18n/en.js` and `no.js`, looked up with `t(lang, key, vars)` from `backend/src/i18n`. The frontend and backend can't share one file: they deploy as separate Vercel services. `backend/test/i18n.test.js` checks that both languages have the same keys and placeholders
- Boat photos are URL-based in Phase 1 (no file upload)
- Passage planner UI lives in `components/passage/` (`PassagePlanner` owns route/time/speed state and the departure window, `PassageMap` handles drawing — start and destination pins and via dots, all draggable, on-map hints — `RouteStops` is the start / via / destination list above the map (Fra/Via/Til in the Norwegian UI) (search, replace, remove, reverse), `routeEdit.js` holds the pure editing rules (a tap fills the start, then the destination, then inserts a via point where it adds the least distance), `DepartureStrip` shows the 48 h best-departure bars, `ShareTrip` + `shareLink.js` build and parse the share link — `/kvalmeindeks?r=lat,lon;…&t=ISO&s=kn&b=presetId` or `b=custom&loa=&disp=&hull=&keel=&n=` — which `Landing` reads once on load and auto-scores, `PassageResults` renders the score and the crew card (`crew.js`: crew multipliers on ISO 2631 MSI and advice tiers), `PlaceSearch` queries `GET /api/places` (`routes/places.js`, cached proxy to Geonorge stedsnavn); editing keeps the last result visible but marked stale); `pages/Landing.jsx` composes these. Boat presets for the public picker are in `components/passage/boatPresets.js`
- Default language is Norwegian for `nb/nn/no` browsers, else English (`i18n/index.js`)
- Design system lives in `design/` (`tokens.json` = source of truth, `design/README.md` = rules) and is mirrored in `frontend/src/theme.css` (per-theme CSS variables: light by default, dark via the OS or `data-theme="dark"`, choice in `src/theme.js`) exposed through `frontend/tailwind.config.js` — never hard-code hex or `bg-white`, or the dark theme breaks. Use the named tokens (`bg-paper`, `bg-surface`, `border-line`, `text-ink`/`text-ink-muted`, `bg-deep text-deep-on` for primary buttons, `text-magenta` for links/accent, `band-*` only for the seasickness score via `bandColor`/`bandInk` in `components/passage/bands.js`), `.label-mono` for field labels, `.data` for measurements, Lucide icons — no emoji. Brand pieces: `components/brand/` (`Wordmark`, `ChartTile`, `Isobaths`)
- Sensor dashboard (`pages/Sensors.jsx`, plan in `docs/sensors-plan.md`): the readings come from Victron's VRM portal (`services/vrm.js`, read-only, cached for a minute, `VRM_ACCESS_TOKEN` + `VRM_INSTALLATION_ID`, only for `SENSOR_BOAT_ID`), which has no wind, depth or speed yet. `GET /api/boats/:id/sensors/latest` returns the newer of VRM and what the boat has pushed itself. The boat can push to `POST /api/sensors/ingest` (Bearer `SENSOR_INGEST_SECRET`, writes only to `SENSOR_BOAT_ID`), `services/sensors.js` drops unknown paths and impossible values, `sensor_readings` stores SI units, and `components/sensors/units.js` does every conversion. Reading is owner only, also for public boats. The sender is a Signal K plugin, `boat/signalk-poor-sophie/` (not installed on the Cerbo yet; read-only, no dependencies, tested in `backend/test/boatPlugin.test.js`); its paths must match `services/sensors.js`. Try it locally with `scripts/simulate-boat.mjs`
- Monitor (`/monitor`, `components/sensors/MonitorReadings.jsx`): four groups (power, environment, weather, sailing data), each split into measured (from the boat) and forecast. The forecast comes from `GET /api/boats/:id/forecast` (`services/forecast.js`): Yr for weather, BarentsWatch for waves and current when `BARENTSWATCH_CLIENT_ID`/`_SECRET` are set, otherwise MET's ocean forecast
- Screens from the boat (`/skjerm`, `pages/Screens.jsx`): the Raspberry Pi at the chart table pushes its composed screens to `POST /api/screen/ingest` (Bearer `SCREEN_INGEST_SECRET`, writes only to `SENSOR_BOAT_ID`), `services/screen.js` checks the shape of every brick, `boat_screens` keeps one row per boat and the page shows all the screens under each other as they look on board: `components/screen/pi.js` is a canvas port of the Pi's `brikker.py` at 1024 x 600 (own colours and DejaVu Sans, not the app's tokens; keep the numbers in step with the Pi), `piLayout.js` the 12 x 8 grid. Below 640 px `components/screen/Brick.jsx` lays the bricks out for a phone instead. The Pi's software belongs to Båt prosjekt. Owner only, also for public boats: the map shows where the boat is. The Pi sends every minute under way and every 30 min in harbour, so the database can sleep
- Calm-passage alerts: bell on a saved passage (`WatchTrip`, `src/push.js`) → `PUT /api/boats/:id/trips/:tripId/watch` + `POST /api/push/subscriptions`; `.github/workflows/calm-passage-alerts.yml` calls `POST /api/watches/run` (Bearer `WATCH_CRON_SECRET`) every 3 h → `services/watches.js` (`decide` / `message` / `runWatches`, 45 s budget) → `services/push.js` (VAPID env). `sw.js` shows the alert and opens `/boats/:id/passage?trip=<id>`, which redirects to `/kvalmeindeks?boat=<id>&trip=<id>`
- PWA: `public/manifest.webmanifest`, `public/icons/`, `public/sw.js` (registered in `main.jsx`, production only). The worker never caches `/api` or map tiles; bump `VERSION` in `sw.js` when its caching rules change. The planner keeps the last result per page in `localStorage` (`<storageKey>:last`) and shows it marked as old on return or offline
- Secrets only in `backend/.env` (never committed); `.env.example` holds placeholders only. CI scans every PR for secrets with gitleaks (default rules plus `.gitleaks.toml`, which adds database URLs with a password). Placeholders like `user:password@localhost` pass
- Public vs private boats: `GET /api/boats/:id` checks `is_public`; private boats require a valid JWT cookie belonging to the owner

## Sensor dashboard
- Read `docs/boat-sensors.md` when working with sensors, Signal K, Victron or the autopilot.
- Read `docs/sensors-plan.md` before building anything on the dashboard.
- Signal K values are in SI units: always convert before showing them.
- Tron is not a professional developer: explain simply, and ask before choices that cost money or can't be undone.

### Database
Single schema file: `backend/db/schema.sql` (idempotent — re-run it after pulling). Core tables `users` and `boats`, plus maintenance, wiki, chat, `trips` (saved passages per boat, `routes/trips.js`), `push_subscriptions`, `sensor_readings` and `boat_screens`. UUIDs via `pgcrypto`. No ORM — raw `pg` pool queries.

### Vercel deployment
- Root `vercel.json` uses Vercel **services**: `frontend` (Vite, SPA fallback to `index.html`) and `backend` (Express, `server.js`, 60 s maxDuration). Top-level rewrites send `/api/*` to the backend and everything else to the frontend.
- The backend receives the original path *with* the `/api` prefix; `server.js` strips it before the routers (same middleware also makes the Google OAuth callback work locally on port 3001).
- The earlier `experimentalServices` config stopped routing `/api` once Vercel's CLI moved past v51 — don't go back to it.
- For production DB, use Neon with pgBouncer pooler endpoint to avoid connection exhaustion in serverless
