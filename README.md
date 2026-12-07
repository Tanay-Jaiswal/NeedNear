# NeedNear (working name)

A hyper-local "verified needs" web app: see real, specific needs of nearby organisations on a map, ranked by an explainable urgency score, and pledge exactly what is missing.

**Status: milestone M1 only** (UI with local seed data, no backend yet). See `docs/knowledge-brief.md` for the product brief.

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

## Real vs mocked (M1)

| Part | Status |
| --- | --- |
| Urgency score, distance calculation | Implemented, unit tested |
| Map, list, filters, detail page, pledge dialog | Implemented, checked manually in a browser |
| Data storage | Mock: in-memory seed data saved to browser localStorage (Supabase in M3) |
| Organisation verification | Mock: "Verification: demo" label only |
| Login / roles | Mock: role dropdown, no authentication |
| User location | Mock: fixed point "Vellore city centre (demo location)" |
| Organisations, people, needs | Fictional seed data (`src/data/seed.js`) |
| Confirming pledges, points, AI intake, duplicate check | Not built yet (M2, M4, M5) |

## Project structure

```
src/lib/api.js        all data access (M1: localStorage, later: Supabase)
src/lib/urgency.js    urgency score 0-100 + reasons
src/lib/distance.js   Haversine distance
src/data/seed.js      fictional organisations and needs around Vellore
src/pages/            MapPage, NeedDetail
src/components/       Navbar, NeedCard, NeedPin, ItemProgress, UrgencyBadge, PledgeDialog, DemoBadge
tests/                Vitest unit tests
```
