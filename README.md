# NeedNear (working name)

A hyper-local "verified needs" web app: see real, specific needs of nearby organisations on a map, ranked by an explainable urgency score, and pledge exactly what is missing.

**Status: M1, M2 and M5 done and tested. M3 (Supabase backend) and M4 (AI intake) are written; their logic and security rules are tested locally, but they have not yet been run against a live Supabase project or the real Claude API.** Without Supabase keys the app runs on local fictional data. See `docs/knowledge-brief.md` for the product brief.

## Run it on your laptop

Needs Node.js 20 or newer (`node -v` to check).

```bash
git clone https://github.com/Tanay-Jaiswal/NeedNear.git
cd NeedNear
npm install
npm run dev        # open the URL it prints, usually http://localhost:5173
npm test           # runs the Vitest unit tests
npm run build      # production build into dist/
```

The map tiles come from OpenStreetMap, so the map background needs internet.
Use the round arrow button in the top bar to reset the demo data.

## AI need intake (M4)

On **Post need**, a coordinator can paste a messy message ("need 20 kambal and 10 kg dal by friday, 35 kids") and press **Fill form with AI**. The form fills in with title, category, deadline, people affected and an item list. The coordinator checks and edits it. Nothing is published until they press **Check and publish**, which also runs the duplicate check. AI suggests, the human approves.

- Claude is called only from the Supabase Edge Function `supabase/functions/parse-need`. The API key is a server secret, never in the browser. Only signed-in coordinators can call it.
- Claude must answer in a fixed JSON shape (structured outputs). The server then validates the reply (`supabase/functions/_shared/intake.js`): it rejects bad shapes, drops items without a quantity, reduces quantities above the category limit (with a warning), and removes any deadline when the message has no time word, so the AI cannot invent one.
- If anything fails (no backend, AI error, refusal, invalid reply), the page says so and the form still works by hand.
- Evaluation: 25 hand-written cases in `eval/intake-cases.json`, scored by `eval/run-eval.js`. **It has not been run yet, so there are no accuracy numbers.** See `docs/ai-eval.md`.

Deploy the function (needs the [Supabase CLI](https://supabase.com/docs/guides/cli), run from the repo folder):

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase secrets set ANTHROPIC_API_KEY=<your key>     # optional: CLAUDE_MODEL=claude-opus-5-5
npx supabase functions deploy parse-need
```

## Duplicate and suspicious-need check (M5)

When a coordinator posts a need (**Post need**), `src/lib/duplicates.js` checks it before it goes live. Rules only, no AI:

- **Likely duplicate** of an open need when all three are true: same organisation or less than 300 m apart; at least 50% of item names match (lower-cased, plurals removed, simple Hinglish synonyms such as kambal = blanket, chawal = rice; "dal" matches "toor dal"); posted within 14 days.
- **Red flags:** an item quantity above the category limit (food 2000, clothing 500, medicine 500, education 1000, hygiene 1000, volunteering 500); a money-only need from an unverified organisation; a deadline in the past.

Clean needs are published. Flagged needs get status `flagged`, are hidden from the public, and appear in the **Moderator queue** (`/moderator`) with the reasons in plain words. The moderator approves (publish) or rejects (close) them, and can approve or reject organisations (demo verification label only).

Known limitation: in Supabase mode the check runs in the browser, so a coordinator who bypasses the UI could publish without it. Moving it into a database function is future work.

## Connect Supabase (optional, M3)

Without this the app uses local demo data in your browser. With it, data lives in a real Postgres database, people sign in, and pages update live.

1. Create a free project at [supabase.com](https://supabase.com).
2. In the dashboard open **SQL Editor** and run, in order:
   1. `supabase/migrations/20261207000000_init.sql` (tables, security rules, functions)
   2. `supabase/migrations/20261207010000_flags_for_coordinators.sql`
   3. `supabase/seed.sql` (the same fictional organisations and needs)
3. **Authentication → Sign In / Providers → Email**: for a demo you can turn off "Confirm email" so new accounts work at once.
4. Copy `.env.example` to `.env` and fill in **Project URL** and **anon public key** from **Project Settings → API**. Never use the `service_role` key in the frontend.
5. `npm run dev`, then create three accounts in the app (for example a helper, `coordinator@example.com`, `moderator@example.com`).
6. Edit the e-mails in `supabase/demo-roles.sql` and run it in the SQL Editor. It makes one account coordinator of all fictional organisations and one a moderator.
7. Live update check: open the helper in one browser and the coordinator in a private window. Pledge as helper, confirm as coordinator: the helper's bar moves without reloading.

`supabase/seed.sql` is generated from `src/data/seed.js` with `node scripts/make-seed-sql.mjs`.

### Security rules (Row Level Security)

The browser talks to the database directly, so the database enforces the rules:

- Anyone can read open needs. Pledges are private to the helper, the organisation's coordinator and moderators.
- Helpers pledge only through the `create_pledge` function, which locks the item row and blocks over-pledging.
- Only the organisation's coordinator can run `confirm_pledge` / `reject_pledge`. Confirming is the only thing that raises `qty_confirmed` and points.
- Users can change their own name, but not their role or points. Only moderators change verification status.

These rules are tested by `supabase/tests/rls_test.sql` (45 checks) on a local Postgres with a stand-in for Supabase's auth schema: `PSQL="psql -U postgres" bash supabase/tests/run-local.sh`.

## What M1 includes

- Map (Leaflet + OpenStreetMap) centred on Vellore, pins coloured by urgency score, SOS pins larger.
- List of needs sorted by urgency (highest first), each with a plain-language reason.
- Filters: category and distance from a fixed demo location.
- Need detail page: per-item bars (green = confirmed received, light blue = pledged / on the way), urgency badge, reason text and the factor breakdown.
- Pledge dialog (Helper role): adds an "on the way" pledge. It does **not** move the confirmed bar. Over-pledging beyond the remaining gap is blocked.
- Demo role switcher: Helper / Coordinator / Moderator (no login yet).
- `src/lib/urgency.js` and `src/lib/distance.js` with Vitest tests in `tests/`.

## What M2 adds (proof of delivery)

- **Coordinator dashboard** (`/coordinator`, Coordinator role): lists pledges waiting for confirmation, with Confirm received / Reject.
- Confirming is the only action that moves the green progress bar and gives the helper points. Rejecting gives nothing.
- A need switches to **fulfilled** automatically when every item is fully confirmed; pledging then stops.
- **Helper profile** (`/profile`, Helper role): points, confirmed deliveries, and pledges "on the way" listed separately.
- Over-pledging is blocked: a pledge can be at most required − confirmed − already on the way.

### Points rule (`src/lib/points.js`)

| Help | Points |
| --- | --- |
| Goods | 10 per bundle. Bundle = 5 for kg and litres, 10 for sheets, 1 for everything else (pcs, packs, kits...). Partial bundles round up. |
| Volunteer hours | 50 per hour |
| SOS need | ×2 |

Example: 12 kg of rice = 3 bundles = 30 points; the same on an SOS need = 60 points.

## Real vs mocked

| Part | Status |
| --- | --- |
| Urgency score, distance, points, pledge limits, auto-fulfil rule | Implemented, unit tested (Vitest) |
| Map, list, filters, detail page, pledge dialog, coordinator dashboard, profile | Implemented, checked in a browser by a script (not yet a committed end-to-end test) |
| Data storage | Mock: in-memory seed data saved to browser localStorage (Supabase in M3) |
| Organisation verification | Mock: "Verification: demo" label only |
| Login / roles | Mock: role dropdown, no authentication. Any coordinator can act for any organisation. |
| User location | Mock: fixed point "Vellore city centre (demo location)" |
| Organisations, people, needs | Fictional seed data (`src/data/seed.js`) |
| Database schema + security rules (RLS) | Implemented, tested on local Postgres 16 with a stand-in auth schema |
| Supabase connection, login, realtime in the app | Implemented, NOT yet tested against a live Supabase project |
| Live update across windows (local mode) | Implemented, checked in a browser (two tabs) |
| Duplicate / red-flag check, post-need form, moderator queue | Check unit tested (16 tests); pages checked in a browser (local mode) |
| AI intake validation (shape checks, clamping, no invented deadline) | Implemented, unit tested (9 tests) |
| AI intake Edge Function + "Fill form with AI" | Implemented, NOT tested against the real Claude API or a deployed function. The eval pipeline was checked only against a fake local API server. |
| AI accuracy | Not measured yet (no numbers anywhere) |

## Project structure

```
src/lib/api.js        all data access; picks Supabase or local mode
src/lib/api-local.js  local mode (fictional data in localStorage)
src/lib/api-supabase.js  Supabase mode (same function names)
src/lib/urgency.js    urgency score 0-100 + reasons
src/lib/distance.js   Haversine distance
src/lib/points.js     impact points for a confirmed delivery
src/lib/pledges.js    pledge limits and the "need is fulfilled" rule
src/lib/duplicates.js duplicate and red-flag check
src/data/seed.js      fictional organisations and needs around Vellore
src/pages/            MapPage, NeedDetail, CoordinatorDashboard, PostNeed, ModeratorQueue, Profile, Login
src/components/       Navbar, NeedCard, NeedPin, ItemProgress, UrgencyBadge, PledgeDialog, DemoBadge
tests/                Vitest unit tests
supabase/migrations/  database tables, security rules, functions
supabase/tests/       security rule tests (SQL)
supabase/functions/   parse-need Edge Function (Claude) + shared intake rules
eval/                 25 hand-written intake cases + scoring script
```
