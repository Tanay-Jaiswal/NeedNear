# NeedNear (working name)

A hyper-local "verified needs" web app: see real, specific needs of nearby organisations on a map, ranked by an explainable urgency score, and pledge exactly what is missing.

**Status: milestones M1 and M2 done** (UI and proof-of-delivery loop on local seed data, no backend yet). See `docs/knowledge-brief.md` for the product brief.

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
| Supabase backend + live updates, AI intake, duplicate check | Not built yet (M3, M4, M5) |

## Project structure

```
src/lib/api.js        all data access (M1: localStorage, later: Supabase)
src/lib/urgency.js    urgency score 0-100 + reasons
src/lib/distance.js   Haversine distance
src/lib/points.js     impact points for a confirmed delivery
src/lib/pledges.js    pledge limits and the "need is fulfilled" rule
src/data/seed.js      fictional organisations and needs around Vellore
src/pages/            MapPage, NeedDetail, CoordinatorDashboard, Profile
src/components/       Navbar, NeedCard, NeedPin, ItemProgress, UrgencyBadge, PledgeDialog, DemoBadge
tests/                Vitest unit tests
```
