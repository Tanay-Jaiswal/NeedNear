// LOCAL backend: data lives in memory and is saved to the browser's localStorage.
// Used when no Supabase keys are set (offline demo, tests, quick start).
// api-supabase.js has the same functions backed by the real database.
// Pages never import this file directly: they import api.js.

import { buildSeed, DEMO_LOCATION, DEMO_HELPER, CATEGORIES } from '../data/seed.js';
import { calculateUrgency } from './urgency.js';
import { haversineKm } from './distance.js';
import { pointsForDelivery } from './points.js';
import { remainingGap, validatePledgeQty, isNeedFulfilled } from './pledges.js';
import { checkNeed } from './duplicates.js';

// v2: added profiles and points (M2). Old v1 data is simply ignored.
const STORAGE_KEY = 'neednear-demo-db-v2';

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
      return { ...item, qty_on_the_way, remaining: remainingGap(item, qty_on_the_way) };
    });
  const full = { ...need, org, items };
  return {
    ...full,
    distanceKm: haversineKm(from, org),
    urgency: calculateUrgency(full),
  };
}

// Joins a pledge with its item, need, organisation and helper (for lists).
function enrichPledge(pledge) {
  const data = getDb();
  const item = data.need_items.find((i) => i.id === pledge.need_item_id);
  const need = data.needs.find((n) => n.id === item.need_id);
  const org = data.organizations.find((o) => o.id === need.org_id);
  const helper = data.profiles.find((p) => p.id === pledge.helper_id);
  return { ...pledge, item, need, org, helper };
}

export function getDemoLocation() {
  return DEMO_LOCATION;
}

export function getCategories() {
  return CATEGORIES;
}

// ---------- Needs ----------

// List needs, filtered and sorted by urgency (highest first).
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

// ---------- Organisations ----------

export async function listOrganizations() {
  return getDb().organizations;
}

// Moderator approves or rejects an organisation (demo verification only).
export async function setOrganizationVerification(orgId, status) {
  const data = getDb();
  const org = data.organizations.find((o) => o.id === orgId);
  if (!org) throw new Error('Organisation not found');
  org.verification_status = status;
  saveDb(data);
  return org;
}

// ---------- Posting needs + moderation ----------

// Coordinator posts a need. The duplicate/red-flag check runs first:
// clean needs go live ('open'), flagged ones wait in the moderator queue.
// draft = { org_id, title, category, deadline, people_affected, is_sos, items: [{name, unit, qty_required, perishable}] }
export async function createNeed(draft) {
  const data = getDb();
  data.flags ||= [];
  const org = data.organizations.find((o) => o.id === draft.org_id);
  if (!org) throw new Error('Choose an organisation');

  const id = `need-${Date.now()}`;
  const candidate = { ...draft, id, org, created_at: new Date().toISOString() };
  const existingNeeds = data.needs.map((n) => ({
    ...n,
    org: data.organizations.find((o) => o.id === n.org_id),
    items: data.need_items.filter((i) => i.need_id === n.id),
  }));
  const check = checkNeed(candidate, { existingNeeds, org });

  data.needs.push({
    id,
    org_id: draft.org_id,
    title: draft.title,
    category: draft.category,
    deadline: draft.deadline,
    people_affected: draft.people_affected,
    is_sos: draft.is_sos,
    status: check.flagged ? 'flagged' : 'open',
    source_text: draft.source_text ?? null,
    created_at: candidate.created_at,
  });
  draft.items.forEach((item, index) => {
    data.need_items.push({
      id: `${id}-item-${index + 1}`,
      need_id: id,
      name: item.name,
      unit: item.unit,
      qty_required: item.qty_required,
      qty_confirmed: 0,
      perishable: Boolean(item.perishable),
    });
  });
  check.reasons.forEach((reason, index) => {
    data.flags.push({ id: `flag-${id}-${index}`, need_id: id, reason, details: null, resolved: false, created_at: candidate.created_at });
  });
  saveDb(data);
  return { id, status: check.flagged ? 'flagged' : 'open', reasons: check.reasons };
}

// Local mode has no server, so no AI. The form still works by hand.
export async function parseNeedText() {
  throw new Error('AI intake needs the Supabase backend (see README). Fill the form manually for now.');
}

export async function listFlaggedNeeds() {
  const data = getDb();
  return data.needs
    .filter((n) => n.status === 'flagged')
    .map((n) => ({
      ...enrichNeed(n, DEMO_LOCATION),
      flags: (data.flags || []).filter((f) => f.need_id === n.id && !f.resolved),
    }));
}

// Moderator decision: approve -> need goes live, reject -> need is closed.
export async function resolveFlaggedNeed(needId, approve) {
  const data = getDb();
  const need = data.needs.find((n) => n.id === needId);
  if (!need || need.status !== 'flagged') throw new Error('Need is not waiting for review');
  need.status = approve ? 'open' : 'closed';
  (data.flags || []).filter((f) => f.need_id === needId).forEach((f) => (f.resolved = true));
  saveDb(data);
}

// ---------- Pledges ----------

// A helper promises to bring something. This does NOT change qty_confirmed:
// only the organisation confirming receipt does that (confirmPledge below).
export async function createPledge({ needItemId, qty, helperId = DEMO_HELPER.id }) {
  const data = getDb();
  const item = data.need_items.find((i) => i.id === needItemId);
  if (!item) throw new Error('Item not found');
  const need = data.needs.find((n) => n.id === item.need_id);
  if (need.status !== 'open') throw new Error('This need is no longer open');

  const error = validatePledgeQty(qty, remainingGap(item, pendingQty(item.id)), item.unit);
  if (error) throw new Error(error);

  const pledge = {
    id: `pledge-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    need_item_id: item.id,
    helper_id: helperId,
    qty: Number(qty),
    type: item.unit === 'hours' ? 'hours' : 'goods',
    status: 'pledged',
    points_awarded: 0,
    created_at: new Date().toISOString(),
    confirmed_at: null,
  };
  data.pledges.push(pledge);
  saveDb(data);
  return pledge;
}

// Pledges waiting for the organisation to confirm or reject. orgId optional.
export async function listPendingPledges(orgId = null) {
  return getDb()
    .pledges.filter((p) => p.status === 'pledged')
    .map(enrichPledge)
    .filter((p) => orgId === null || p.org.id === orgId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

// Coordinator confirms the organisation received the pledge. This is the ONLY
// place where progress (qty_confirmed) and helper points go up.
export async function confirmPledge(pledgeId) {
  const data = getDb();
  const pledge = data.pledges.find((p) => p.id === pledgeId);
  if (!pledge || pledge.status !== 'pledged') throw new Error('Pledge is not waiting for confirmation');

  const item = data.need_items.find((i) => i.id === pledge.need_item_id);
  const need = data.needs.find((n) => n.id === item.need_id);

  item.qty_confirmed += pledge.qty;
  pledge.status = 'confirmed';
  pledge.confirmed_at = new Date().toISOString();
  pledge.points_awarded = pointsForDelivery({
    type: pledge.type,
    qty: pledge.qty,
    unit: item.unit,
    isSos: need.is_sos,
  });

  const helper = data.profiles.find((p) => p.id === pledge.helper_id);
  if (helper) helper.points += pledge.points_awarded;

  // Auto-fulfil the need when every item is fully confirmed.
  const needItems = data.need_items.filter((i) => i.need_id === need.id);
  if (isNeedFulfilled(needItems)) need.status = 'fulfilled';

  saveDb(data);
  return enrichPledge(pledge);
}

// Coordinator says the help never arrived. No progress, no points.
export async function rejectPledge(pledgeId) {
  const data = getDb();
  const pledge = data.pledges.find((p) => p.id === pledgeId);
  if (!pledge || pledge.status !== 'pledged') throw new Error('Pledge is not waiting for confirmation');
  pledge.status = 'rejected';
  saveDb(data);
  return enrichPledge(pledge);
}

// ---------- Profiles ----------

export async function getProfile(helperId = DEMO_HELPER.id) {
  const data = getDb();
  const profile = data.profiles.find((p) => p.id === helperId);
  const pledges = data.pledges
    .filter((p) => p.helper_id === helperId)
    .map(enrichPledge)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return {
    ...profile,
    confirmed: pledges.filter((p) => p.status === 'confirmed'),
    onTheWay: pledges.filter((p) => p.status === 'pledged'),
    rejected: pledges.filter((p) => p.status === 'rejected'),
  };
}

// ---------- Demo session (local mode has no real login) ----------

export async function getCurrentProfile() {
  return null;
}

export function onAuthChange() {
  return () => {};
}

// Live updates across browser tabs: another tab saving to localStorage fires a
// "storage" event here. Returns a function that stops listening.
export function subscribeToChanges(callback) {
  function handleStorage(event) {
    if (event.key !== STORAGE_KEY) return;
    db = null; // forget the cached copy so the next read loads the new data
    callback();
  }
  window.addEventListener('storage', handleStorage);
  return () => window.removeEventListener('storage', handleStorage);
}

// Puts the demo back to the original fictional seed data.
export async function resetDemoData() {
  db = buildSeed();
  saveDb(db);
}
