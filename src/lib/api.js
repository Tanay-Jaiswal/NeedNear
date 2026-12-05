// ALL data access goes through this file.
// M1 version: data lives in memory and is saved to the browser's localStorage.
// In M3 we replace the inside of these functions with Supabase calls,
// keeping the same function names, so pages and components do not change.
// Functions return Promises (async) because the Supabase version will be async too.

import { buildSeed, DEMO_LOCATION, DEMO_HELPER, CATEGORIES } from '../data/seed.js';
import { calculateUrgency } from './urgency.js';
import { haversineKm } from './distance.js';

const STORAGE_KEY = 'neednear-demo-db-v1';

function loadDb() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    // Corrupt or unavailable storage: fall back to fresh seed data.
  }
  const fresh = buildSeed();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Private mode etc. The demo still works for this page load.
  }
}

let db = null;
function getDb() {
  if (!db) db = loadDb();
  return db;
}

// Sum of pledges that are promised but not yet confirmed by the organisation.
function pendingQty(itemId) {
  return getDb()
    .pledges.filter((p) => p.need_item_id === itemId && p.status === 'pledged')
    .reduce((sum, p) => sum + p.qty, 0);
}

// Joins a need with its organisation, items, distance and urgency score.
function enrichNeed(need, from) {
  const data = getDb();
  const org = data.organizations.find((o) => o.id === need.org_id);
  const items = data.need_items
    .filter((item) => item.need_id === need.id)
    .map((item) => {
      const qty_on_the_way = pendingQty(item.id);
      const remaining = Math.max(item.qty_required - item.qty_confirmed - qty_on_the_way, 0);
      return { ...item, qty_on_the_way, remaining };
    });
  const full = { ...need, org, items };
  return {
    ...full,
    distanceKm: haversineKm(from, org),
    urgency: calculateUrgency(full),
  };
}

export function getDemoLocation() {
  return DEMO_LOCATION;
}

export function getCategories() {
  return CATEGORIES;
}

// List open needs, filtered and sorted by urgency (highest first).
export async function listNeeds({ category = 'all', maxKm = null, from = DEMO_LOCATION } = {}) {
  return getDb()
    .needs.filter((n) => n.status === 'open' || n.status === 'fulfilled')
    .map((n) => enrichNeed(n, from))
    .filter((n) => category === 'all' || n.category === category)
    .filter((n) => maxKm === null || n.distanceKm <= maxKm)
    .sort((a, b) => b.urgency.score - a.urgency.score || a.distanceKm - b.distanceKm);
}

export async function getNeed(id, from = DEMO_LOCATION) {
  const need = getDb().needs.find((n) => n.id === id);
  return need ? enrichNeed(need, from) : null;
}

// A helper promises to bring something. This does NOT change qty_confirmed:
// only the organisation confirming receipt does that (milestone M2).
export async function createPledge({ needItemId, qty, helperId = DEMO_HELPER.id }) {
  const data = getDb();
  const item = data.need_items.find((i) => i.id === needItemId);
  if (!item) throw new Error('Item not found');

  const amount = Number(qty);
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Enter a whole number above 0');

  const remaining = item.qty_required - item.qty_confirmed - pendingQty(item.id);
  if (amount > remaining) {
    throw new Error(`Only ${Math.max(remaining, 0)} ${item.unit} still needed`);
  }

  const pledge = {
    id: `pledge-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    need_item_id: item.id,
    helper_id: helperId,
    qty: amount,
    type: item.unit === 'hours' ? 'hours' : 'goods',
    status: 'pledged',
    created_at: new Date().toISOString(),
    confirmed_at: null,
  };
  data.pledges.push(pledge);
  saveDb(data);
  return pledge;
}

export async function listMyPledges(helperId = DEMO_HELPER.id) {
  return getDb().pledges.filter((p) => p.helper_id === helperId);
}

// Puts the demo back to the original fictional seed data.
export async function resetDemoData() {
  db = buildSeed();
  saveDb(db);
}
