# AI intake evaluation

**Status: NOT RUN YET.** There are no accuracy numbers for the AI intake. Do not quote any until the table below is filled from a real run.

## What we measure

`eval/intake-cases.json` holds 25 messy need messages written by hand (English, Hindi in Devanagari, Hinglish, typos, relative dates). All of them are fictional. Each one has the correct structured answer, also written by hand. `today` is fixed at 2026-12-07 so that relative dates like "by friday" have one right answer.

`eval/run-eval.js` sends every message through the same prompt, JSON schema and validation that the app uses (`supabase/functions/_shared/intake.js`), then compares the result with the expected answer:

- **Expected items found:** an expected item counts as found if the AI returned an item with a matching name (same name matching as the duplicate check, so "Blankets" matches "blanket").
- **Quantity / unit correct:** for found items, the number or unit is exactly equal.
- **Extra items:** items the AI returned that were not expected.
- **Category, deadline, people affected:** exact match. "No deadline" and "not given" count as correct only if the AI also returned null.
- **Failed replies:** API errors, refusals, invalid JSON, or replies the validator rejected.

## How to run

```bash
ant auth login            # or: export ANTHROPIC_API_KEY=...
node eval/run-eval.js     # default model: claude-opus-5-5
```

The script costs real API money (25 small requests). It saves every answer to `eval/results/`. Paste the printed table below, and write down the cases that failed and why.

## Results

_Not run yet._

## Known weak spots (expected, not measured)

- Some cases are honestly ambiguous. For example, "Mon-Fri this week" could have a deadline of Friday or none. The expected answer is one reasonable reading.
- Volunteer cases need multiplication ("4 people x 5 hrs" = 20 hours). These are a good test of whether the model follows the "hours" rule.
- The deadline guard removes any AI deadline when the message has no time word. This blocks invented dates, but it can also remove a correct date written in an unusual way.
