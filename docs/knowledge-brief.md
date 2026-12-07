# Knowledge brief: NeedNear (working name)

Upload this file to the Claude project's knowledge. It is the product source of truth.

## 1. One line
See a real need near you, help with exactly what is missing, and get credit only when the help actually arrives.

## 2. Problem
People want to help locally but:
- they don't know who nearby needs help, or what exactly is needed;
- needs live in scattered WhatsApp forwards and posts, often duplicated, outdated or fake;
- donations pile up on one popular place while others get nothing (5 people bring rice, nobody brings blankets);
- apps that reward "pledges" get gamed: people pledge, collect points, and never deliver.

## 3. Users
- **Helper** (student, working person, college club): wants a quick, trustworthy way to help near them.
- **Organisation coordinator** (shelter, old-age home, community kitchen): wants to post needs fast and stop getting the wrong items.
- **Moderator** (admin, can be you in the demo): approves organisations and reviews flagged needs.

## 4. What the reference deck does (SocialCause, another team)
Map of verified organisations with pins coloured by how much of each need is fulfilled, itemised progress bars, contribute (money / goods / volunteer hours), SOS grid, impact points, teams and leaderboard. Good ideas, but: "100% verified" is a claim they cannot prove in a short build, points look like they are given on contribution (easy to game), and it has no real intelligence beyond a colour formula.

**We do not copy their name, slogan, layout, colours, screenshots or text.** We use the general category (local needs map) and differentiate on the points below.

## 5. Our differentiators (the pitch)
1. **AI need intake.** A coordinator pastes a messy message (English, Hindi or Hinglish), for example "need 20 kambal and 10 kg dal by friday, 35 kids", and the app turns it into a structured list: item, quantity, unit, category, deadline, people affected. The coordinator checks and edits it before publishing. AI suggests, the human approves.
2. **Duplicate and suspicious-need check.** Before publishing, the app checks for near-duplicates (same organisation or nearby location, overlapping items, recent dates) and simple red flags (huge quantities, cash-only asks, unverified organisation). Flagged needs go to the moderator queue. Rules first, AI only to explain or compare text.
3. **Explainable urgency score (0–100).** Ranks needs by a transparent formula, not just "% fulfilled": deadline closeness, gap left, people affected, perishability (food/medicine), and an SOS flag. The UI shows *why*: "High: deadline in 2 days, 70% of blankets still missing".
4. **Points on proof, not promises.** A helper *pledges*; the organisation *confirms receipt* (or rejects). Only confirmed deliveries add impact points and move the progress bar. Pledges show separately as "on the way", which also prevents over-donation.

## 6. MVP scope (build this first)
- Map (Leaflet + OpenStreetMap) with need pins coloured by urgency score; list view sorted by urgency; filters by category and distance.
- Need detail page: item list with progress (confirmed vs pledged vs required), urgency reason, organisation info with a "Verification: demo" badge.
- Pledge flow for goods and volunteer hours; mock money flow clearly labelled "Demo, no money moves".
- Coordinator dashboard: AI intake (paste text, review structured items, publish), confirm or reject pledges.
- Moderator queue: approve organisations, review flagged needs.
- Helper profile: confirmed contributions and points.
- Seed data: 8–12 fictional organisations and 20–30 needs around one city (for example Vellore), clearly fictional.

## 7. Stretch (only after MVP works)
Teams and a team leaderboard; SOS needs with a short expiry; event sign-ups; email notifications; PWA install; Hindi UI strings.

## 8. Non-goals (do not build)
Real payments or UPI, real KYC or government ID checks, native mobile app, chat between users, blockchain, a custom ML model training pipeline.

## 9. Suggested stack (beginner-friendly, free tiers)
| Part | Choice | Why |
| --- | --- | --- |
| Frontend | React + Vite + JavaScript + Tailwind CSS | Fast, simple, deploys free on Vercel |
| Map | react-leaflet + OpenStreetMap tiles | Free, no API key |
| Backend/DB | Supabase (Postgres, Auth, Row Level Security, Realtime) | One service for DB, login, live updates; you can explain SQL |
| AI | Claude API called from a server function (Supabase Edge Function or Vercel function) | API key never in the browser |
| Tests | Vitest for logic (urgency score, duplicate rules, points) + one Playwright happy-path test | Proves the core logic |

Distance: start with a simple Haversine formula in JS (easy to explain). Move to PostGIS only if needed.

## 10. Urgency score (starting formula, tune later)
```
gap        = 1 - confirmed/required            (0..1, averaged over items)
deadline   = 1 if ≤1 day, 0.7 if ≤3, 0.4 if ≤7, 0.1 otherwise
people     = min(people_affected / 100, 1)
perishable = 1 if any item is food or medicine, else 0
score = round(100 * (0.40*gap + 0.30*deadline + 0.15*people + 0.15*perishable))
SOS need → score = max(score, 90)
Colour: ≥75 red, 50–74 orange, 25–49 yellow, <25 green
```
Keep the formula in one pure function with unit tests, so you can explain and change it.

## 11. How we will measure the AI part (honestly)
Write 25 realistic messy need messages by hand, with the correct structured answer for each. Run the intake on all of them and report: items correct, quantities correct, deadlines correct. Show the real numbers in the README, including failures. Never present an accuracy number we did not measure.

## 12. Demo story (3 minutes)
1. Helper opens the map near Vellore and sees red, orange and green pins, sorted by urgency with reasons.
2. Opens a red need: "Blankets 6/30 confirmed, 4 on the way, deadline in 2 days".
3. Pledges 5 blankets → shows as "on the way", progress bar unchanged.
4. Switch to coordinator: confirms receipt → bar moves, score drops, pin colour changes live, helper gets points.
5. Coordinator pastes a Hinglish message → AI builds the item list → check flags it as a likely duplicate of an existing need → moderator queue.
6. Close: "Points on proof, not promises" + what is real vs mocked.

## 13. Open questions (ask Tanay when relevant)
- (Answered Dec 7: not a hackathon, a personal project. No judging criteria or deadline. Team size: solo.)
- Final product name.
- Solo or team? Who builds what?
