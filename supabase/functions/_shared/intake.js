// AI need intake: the prompt, the JSON shape we ask Claude for, and the
// server-side validation of whatever comes back.
// Shared by: the Edge Function (supabase/functions/parse-need), the eval script
// (eval/run-eval.js) and the unit tests (tests/intake.test.js).
// Plain JavaScript with no imports, so Deno (Edge Function), Node and Vite can all load it.

export const CATEGORIES = ['food', 'clothing', 'medicine', 'education', 'hygiene', 'volunteering'];

// Same limits as the red-flag check in src/lib/duplicates.js.
export const QUANTITY_LIMITS = {
  food: 2000,
  clothing: 500,
  medicine: 500,
  education: 1000,
  hygiene: 1000,
  volunteering: 500,
};

export const MAX_INPUT_CHARS = 2000;

export const SYSTEM_PROMPT = `You turn short, messy messages from charity coordinators in India into a structured need.
Messages may be in English, Hindi (Devanagari) or Hinglish (Hindi in Latin letters), with typos.

Rules:
- Only use information that is in the message. Do not guess or add items that are not mentioned.
- items: one entry per thing asked for. "name" in simple English (translate Hindi words: kambal -> Blankets, chawal -> Rice, daal -> Dal, doodh -> Milk, dawai -> Medicine). "qty" is a whole number. "unit" is short and lower-case: pcs, kg, litres, packs, boxes, pairs, dozen, hours, etc. Use "pcs" for countable things with no unit. Volunteer time is unit "hours".
- perishable: true for food that spoils quickly (milk, vegetables, fruit, bread, eggs, cooked food) and for medicines; false otherwise (rice, dal and other dry rations are false).
- category: exactly one of food, clothing, medicine, education, hygiene, volunteering - pick the main one.
- deadline: a date "YYYY-MM-DD" ONLY if the message gives a date or time limit (for example "by Friday", "kal tak" = by tomorrow, "15 Dec"). Work it out from today's date, which is given with the message. If the message gives no time limit, use null. Never invent one.
- people_affected: a whole number only if the message says how many people/children/residents; otherwise null.
- title: a short English title, max 8 words.
- notes: anything important that did not fit (pickup times, contact person role), or "".`;

// JSON schema for structured outputs: Claude's reply must match this shape.
export const NEED_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    category: { type: 'string', enum: CATEGORIES },
    deadline: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    people_affected: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          qty: { type: 'integer' },
          unit: { type: 'string' },
          perishable: { type: 'boolean' },
        },
        required: ['name', 'qty', 'unit', 'perishable'],
        additionalProperties: false,
      },
    },
    notes: { type: 'string' },
  },
  required: ['title', 'category', 'deadline', 'people_affected', 'items', 'notes'],
  additionalProperties: false,
};

export function buildUserMessage(text, today) {
  return `Today's date: ${today}\n\nMessage:\n${text}`;
}

// The exact Claude request, used by both the Edge Function and the eval script,
// so the eval measures what the app really sends.
export function buildIntakeRequest(text, today, model = 'claude-opus-5-5') {
  return {
    model,
    max_tokens: 4000,
    // If the main model declines, the API retries on a fallback model in the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM_PROMPT,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: NEED_JSON_SCHEMA } },
    messages: [{ role: 'user', content: buildUserMessage(text, today) }],
  };
}

// Reads Claude's reply: returns { raw } or { error }.
export function readIntakeResponse(response) {
  if (response.stop_reason === 'refusal') return { error: 'The AI declined this message' };
  if (response.stop_reason === 'max_tokens') return { error: 'The AI reply was cut off' };
  const textBlock = response.content.find((block) => block.type === 'text');
  try {
    return { raw: JSON.parse(textBlock?.text ?? '') };
  } catch {
    return { error: 'The AI reply was not valid JSON' };
  }
}

// Words that show the message mentions a time limit ("by friday", "kal tak", "15th",
// "15/12", "in 3 days"). Plain numbers do NOT count: they are usually quantities.
// If no cue appears, a deadline from the AI must be invented, so we drop it.
const DATE_CUE =
  /\d{1,2}(st|nd|rd|th)\b|\d{1,2}[/.-]\d{1,2}|\d+\s*(days?|din|weeks?|hafte)\b|today|tonight|tomorrow|tmrw|week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\b(mon|tue|wed|thu|fri|sat|sun)\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\bby\b|before|until|till|\baaj\b|\bkal\b|parso|\btak\b|somvar|mangalvar|budhvar|guruvar|shukravar|shanivar|ravivar|itwar|aaj|आज|कल|परसों|तक|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार/i;

// Checks and cleans the AI output. Never trusts it blindly.
// Returns { ok: true, need, warnings } or { ok: false, error }.
export function validateParsedNeed(raw, sourceText = '') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'AI reply was not an object' };
  if (!Array.isArray(raw.items)) return { ok: false, error: 'AI reply had no item list' };

  const warnings = [];
  const category = CATEGORIES.includes(raw.category) ? raw.category : null;
  if (!category) warnings.push('Category not recognised: please choose one');
  const limit = QUANTITY_LIMITS[category] ?? 1000;

  const items = [];
  for (const item of raw.items) {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    let qty = Math.round(Number(item?.qty));
    if (!name) {
      warnings.push('Dropped an item with no name');
      continue;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      warnings.push(`Dropped "${name}": quantity missing or not above 0`);
      continue;
    }
    if (qty > limit) {
      warnings.push(`"${name}": ${qty} looked too large, reduced to ${limit}. Please check.`);
      qty = limit;
    }
    const unit = typeof item.unit === 'string' && item.unit.trim() ? item.unit.trim().toLowerCase() : 'pcs';
    items.push({ name: name.slice(0, 80), qty, unit: unit.slice(0, 20), perishable: item.perishable === true });
  }
  if (items.length === 0) return { ok: false, error: 'No usable items found in the message' };

  let deadline = null;
  if (typeof raw.deadline === 'string' && raw.deadline.trim()) {
    const match = raw.deadline.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    const valid = match && !Number.isNaN(Date.parse(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`));
    if (!valid) {
      warnings.push('Deadline was not a valid date, so it was removed');
    } else if (!DATE_CUE.test(sourceText)) {
      warnings.push('The message gives no date, so the suggested deadline was removed');
    } else {
      deadline = `${match[1]}-${match[2]}-${match[3]}`;
    }
  }

  let people = null;
  if (raw.people_affected !== null && raw.people_affected !== undefined) {
    const n = Math.round(Number(raw.people_affected));
    if (Number.isFinite(n) && n > 0 && n <= 100000) people = n;
    else warnings.push('People affected was not a sensible number, so it was removed');
  }

  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 100) : 'New need';
  const notes = typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 500) : '';

  return { ok: true, need: { title, category, deadline, people_affected: people, items, notes }, warnings };
}
