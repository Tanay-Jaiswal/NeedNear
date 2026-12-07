// Runs the AI intake on the 25 hand-written cases in eval/intake-cases.json and
// reports field-level accuracy. Uses the SAME prompt, schema and validation as the app.
//
//   ant auth login        # or: export ANTHROPIC_API_KEY=...
//   node eval/run-eval.js [--model claude-opus-5-5]
//
// Each run costs real API money (25 small requests). Results are saved to
// eval/results/<timestamp>.json. Copy the printed table into docs/ai-eval.md.

import Anthropic from '@anthropic-ai/sdk';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildIntakeRequest, readIntakeResponse, validateParsedNeed } from '../supabase/functions/_shared/intake.js';
import { itemsMatch } from '../src/lib/duplicates.js';

const modelArg = process.argv.indexOf('--model');
const model = modelArg > -1 ? process.argv[modelArg + 1] : 'claude-opus-5-5';
const { today, cases } = JSON.parse(readFileSync(new URL('./intake-cases.json', import.meta.url), 'utf8'));
const client = new Anthropic();

// Compare one case. Items are matched by name (same normalising as the duplicate check).
function score(expected, got) {
  const s = { itemsExpected: expected.items.length, itemsFound: 0, itemsPredicted: got?.items.length ?? 0,
    qtyCorrect: 0, unitCorrect: 0, category: false, deadline: false, people: false };
  if (!got) return s;
  const used = new Set();
  for (const e of expected.items) {
    const index = got.items.findIndex((g, i) => !used.has(i) && itemsMatch(e.name, g.name));
    if (index === -1) continue;
    used.add(index);
    s.itemsFound += 1;
    if (got.items[index].qty === e.qty) s.qtyCorrect += 1;
    if (got.items[index].unit === e.unit) s.unitCorrect += 1;
  }
  s.category = got.category === expected.category;
  s.deadline = got.deadline === expected.deadline;
  s.people = got.people_affected === expected.people_affected;
  return s;
}

const rows = [];
for (const c of cases) {
  let got = null;
  let error = null;
  try {
    const response = await client.beta.messages.create(buildIntakeRequest(c.text, today, model));
    const read = readIntakeResponse(response);
    if (read.error) error = read.error;
    else {
      const result = validateParsedNeed(read.raw, c.text);
      if (result.ok) got = result.need;
      else error = result.error;
    }
  } catch (err) {
    error = err instanceof Anthropic.APIError ? `API error ${err.status}: ${err.message}` : String(err);
  }
  const s = score(c.expected, got);
  rows.push({ id: c.id, text: c.text, expected: c.expected, got, error, score: s });
  console.log(`${c.id}: items ${s.itemsFound}/${s.itemsExpected}, qty ${s.qtyCorrect}, deadline ${s.deadline ? 'ok' : 'WRONG'}${error ? `, ERROR ${error}` : ''}`);
}

const sum = (key) => rows.reduce((total, r) => total + Number(r.score[key]), 0);
const pct = (a, b) => (b === 0 ? 'n/a' : `${((100 * a) / b).toFixed(0)}% (${a}/${b})`);
const totalExpected = sum('itemsExpected');
const failures = rows.filter((r) => r.error).length;

const table = [
  `Model: ${model} · cases: ${rows.length} · date run: ${new Date().toISOString().slice(0, 10)}`,
  '',
  '| Measure | Result |',
  '| --- | --- |',
  `| Replies that failed (error / invalid) | ${failures} of ${rows.length} |`,
  `| Expected items found | ${pct(sum('itemsFound'), totalExpected)} |`,
  `| Extra items the AI added | ${sum('itemsPredicted') - sum('itemsFound')} |`,
  `| Quantity correct (of expected items) | ${pct(sum('qtyCorrect'), totalExpected)} |`,
  `| Unit correct (of expected items) | ${pct(sum('unitCorrect'), totalExpected)} |`,
  `| Category correct | ${pct(sum('category'), rows.length)} |`,
  `| Deadline correct (incl. "no deadline") | ${pct(sum('deadline'), rows.length)} |`,
  `| People affected correct (incl. "not given") | ${pct(sum('people'), rows.length)} |`,
].join('\n');

mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
const file = new URL(`./results/${new Date().toISOString().replace(/[:.]/g, '-')}.json`, import.meta.url);
writeFileSync(file, JSON.stringify({ model, today, rows }, null, 2));
console.log(`\n${table}\n\nFull results: ${file.pathname}`);
