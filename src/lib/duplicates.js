// Duplicate and suspicious-need check (milestone M5).
// Pure rules, no AI: easy to test and to explain. A flagged need goes to the
// moderator queue with the reasons below shown in plain words.
//
// Likely duplicate of an existing OPEN need when ALL of these are true:
//   1. same organisation, OR less than 300 m apart
//   2. they share at least 50% of item names (after normalising, see below)
//   3. the existing need was created within 14 days of the new one
//
// Red flags (any one is enough):
//   - an item quantity above the limit for its category
//   - a money-only need from an organisation that is not verified
//   - a deadline that is already in the past

import { haversineKm } from './distance.js';

export const NEARBY_KM = 0.3;
export const RECENT_DAYS = 14;
export const MIN_ITEM_OVERLAP = 0.5;

// Max believable quantity of ONE item in one need, per category.
export const QUANTITY_LIMITS = {
  food: 2000,
  clothing: 500,
  medicine: 500,
  education: 1000,
  hygiene: 1000,
  volunteering: 500,
};
const DEFAULT_LIMIT = 1000;

const MONEY_UNITS = ['inr', 'rupees', 'rs', '₹'];

// Simple Hindi/Hinglish -> English synonyms so "kambal" matches "blanket".
const SYNONYMS = {
  kambal: 'blanket',
  razai: 'blanket',
  chawal: 'rice',
  daal: 'dal',
  dhal: 'dal',
  atta: 'flour',
  doodh: 'milk',
  dawai: 'medicine',
  dawa: 'medicine',
  sabun: 'soap',
  chadar: 'sheet',
  paani: 'water',
  pani: 'water',
  kapde: 'clothes',
  chappal: 'footwear',
  kitab: 'book',
  kitabein: 'book',
  anda: 'egg',
  ande: 'egg',
};

// "Woollen Blankets!" -> ["woollen", "blanket"]
export function itemTokens(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-zऀ-ॿ\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => SYNONYMS[word] || word)
    .map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word))
    .map((word) => SYNONYMS[word] || word);
}

// Two item names match if every word of the shorter name appears in the longer one:
// "dal" matches "toor dal", "kambal" matches "blankets".
export function itemsMatch(a, b) {
  const ta = itemTokens(a);
  const tb = itemTokens(b);
  if (ta.length === 0 || tb.length === 0) return false;
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return short.every((word) => long.includes(word));
}

// Share of items that also appear in the other need (out of the smaller list).
export function itemOverlap(itemsA, itemsB) {
  if (itemsA.length === 0 || itemsB.length === 0) return 0;
  const [small, big] = itemsA.length <= itemsB.length ? [itemsA, itemsB] : [itemsB, itemsA];
  const matched = small.filter((a) => big.some((b) => itemsMatch(a.name, b.name))).length;
  return matched / small.length;
}

function daysBetween(a, b) {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / (24 * 60 * 60 * 1000);
}

// candidate / existing: { id, org_id, org: {lat, lng}, items: [{name}], created_at, status }
export function findDuplicates(candidate, existingNeeds) {
  const results = [];
  for (const other of existingNeeds) {
    if (other.id === candidate.id || other.status !== 'open') continue;

    const sameOrg = other.org_id === candidate.org_id;
    const distanceKm = haversineKm(candidate.org, other.org);
    if (!sameOrg && distanceKm >= NEARBY_KM) continue;

    const overlap = itemOverlap(candidate.items, other.items);
    if (overlap < MIN_ITEM_OVERLAP) continue;

    if (daysBetween(candidate.created_at, other.created_at) > RECENT_DAYS) continue;

    const where = sameOrg ? 'same organisation' : `${Math.round(distanceKm * 1000)} m away`;
    results.push({
      need: other,
      reason: `Looks like a duplicate of "${other.title}" (${where}, ${Math.round(overlap * 100)}% of items match, posted within ${RECENT_DAYS} days)`,
    });
  }
  return results;
}

export function findRedFlags(candidate, org, now = new Date()) {
  const reasons = [];
  const limit = QUANTITY_LIMITS[candidate.category] ?? DEFAULT_LIMIT;

  for (const item of candidate.items) {
    if (item.qty_required > limit) {
      reasons.push(`Very large quantity: ${item.qty_required} ${item.unit} of ${item.name} (limit for ${candidate.category} is ${limit})`);
    }
  }

  const moneyOnly =
    candidate.items.length > 0 && candidate.items.every((i) => MONEY_UNITS.includes(String(i.unit).toLowerCase()));
  if (moneyOnly && org?.verification_status !== 'demo_verified') {
    reasons.push('Asks only for money, and the organisation is not verified');
  }

  if (candidate.deadline && new Date(candidate.deadline).getTime() < new Date(now).getTime()) {
    reasons.push('Deadline is already in the past');
  }

  return reasons;
}

// Main entry point: should this new need go to the moderator first?
export function checkNeed(candidate, { existingNeeds = [], org = candidate.org, now = new Date() } = {}) {
  const duplicates = findDuplicates(candidate, existingNeeds);
  const reasons = [...duplicates.map((d) => d.reason), ...findRedFlags(candidate, org, now)];
  return { flagged: reasons.length > 0, reasons, duplicates };
}
