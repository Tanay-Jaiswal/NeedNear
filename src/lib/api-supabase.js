// SUPABASE backend: same function names as api-local.js, backed by the real database.
// The important rules (who may confirm, over-pledging, points) are enforced IN the
// database by Row Level Security and the functions in supabase/migrations.
// This file only reads data and calls those functions.

import { supabase } from './supabaseClient.js';
import { DEMO_LOCATION } from '../data/seed.js';
import { calculateUrgency } from './urgency.js';
import { haversineKm } from './distance.js';
import { remainingGap } from './pledges.js';
import { checkNeed } from './duplicates.js';

// Supabase returns { data, error }. This turns an error into a normal JS error.
function unwrap({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

// Adds remaining gap, distance and urgency to a need row (same shape as local mode).
function enrichNeed(row, from) {
  const items = (row.items || []).map((item) => ({
    ...item,
    remaining: remainingGap(item, item.qty_on_the_way),
  }));
  const full = { ...row, items };
  return { ...full, distanceKm: haversineKm(from, row.org), urgency: calculateUrgency(full) };
}

const NEED_SELECT = '*, org:organizations(*), items:need_items(*)';
const PLEDGE_SELECT = '*, helper:profiles(id, name), item:need_items(*, need:needs(*, org:organizations(*)))';

// Flattens a pledge row to { ...pledge, item, need, org, helper } like local mode.
function flattenPledge(row) {
  const { need, ...item } = row.item;
  const { org, ...needOnly } = need;
  return { ...row, item, need: needOnly, org, helper: row.helper };
}

async function fetchPledge(id) {
  const row = unwrap(await supabase.from('pledges').select(PLEDGE_SELECT).eq('id', id).single());
  return flattenPledge(row);
}

// ---------- Needs ----------

export async function listNeeds({ category = 'all', maxKm = null, from = DEMO_LOCATION } = {}) {
  let query = supabase.from('needs').select(NEED_SELECT).in('status', ['open', 'fulfilled']);
  if (category !== 'all') query = query.eq('category', category);
  const rows = unwrap(await query);
  return rows
    .map((row) => enrichNeed(row, from))
    .filter((n) => maxKm === null || n.distanceKm <= maxKm)
    .sort((a, b) => b.urgency.score - a.urgency.score || a.distanceKm - b.distanceKm);
}

export async function getNeed(id, from = DEMO_LOCATION) {
  const row = unwrap(await supabase.from('needs').select(NEED_SELECT).eq('id', id).maybeSingle());
  return row ? enrichNeed(row, from) : null;
}

// ---------- Organisations ----------

export async function listOrganizations() {
  return unwrap(await supabase.from('organizations').select('*').order('name'));
}

export async function setOrganizationVerification(orgId, status) {
  return unwrap(
    await supabase.from('organizations').update({ verification_status: status }).eq('id', orgId).select().single(),
  );
}

// ---------- Posting needs + moderation ----------

// NOTE: the duplicate check runs in the browser here. A coordinator with
// technical skill could skip it; moving it into a database function is future work.
export async function createNeed(draft) {
  const org = unwrap(await supabase.from('organizations').select('*').eq('id', draft.org_id).single());
  const existingNeeds = unwrap(await supabase.from('needs').select(NEED_SELECT).eq('status', 'open'));
  const created_at = new Date().toISOString();
  const check = checkNeed({ ...draft, id: null, org, created_at }, { existingNeeds, org });
  const status = check.flagged ? 'flagged' : 'open';

  const need = unwrap(
    await supabase
      .from('needs')
      .insert({
        org_id: draft.org_id,
        title: draft.title,
        category: draft.category,
        deadline: draft.deadline,
        people_affected: draft.people_affected,
        is_sos: draft.is_sos,
        status,
        source_text: draft.source_text ?? null,
      })
      .select()
      .single(),
  );
  unwrap(
    await supabase.from('need_items').insert(
      draft.items.map((item) => ({
        need_id: need.id,
        name: item.name,
        unit: item.unit,
        qty_required: item.qty_required,
        perishable: Boolean(item.perishable),
      })),
    ),
  );
  if (check.flagged) {
    unwrap(await supabase.from('flags').insert(check.reasons.map((reason) => ({ need_id: need.id, reason }))));
  }
  return { id: need.id, status, reasons: check.reasons };
}

// Sends a messy message to the parse-need Edge Function (Claude runs on the server).
export async function parseNeedText(text) {
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the user's time zone
  const { data, error } = await supabase.functions.invoke('parse-need', { body: { text, today } });
  if (error) {
    // The function returns { error } with a readable message; try to show it.
    const detail = await error.context?.json?.().catch(() => null);
    throw new Error(detail?.error || 'AI intake is not available. Fill the form manually.');
  }
  return data; // { need, warnings, model }
}

export async function listFlaggedNeeds() {
  const rows = unwrap(
    await supabase.from('needs').select(`${NEED_SELECT}, flags(*)`).eq('status', 'flagged').order('created_at'),
  );
  return rows.map((row) => ({ ...enrichNeed(row, DEMO_LOCATION), flags: row.flags.filter((f) => !f.resolved) }));
}

export async function resolveFlaggedNeed(needId, approve) {
  unwrap(await supabase.from('needs').update({ status: approve ? 'open' : 'closed' }).eq('id', needId));
  unwrap(await supabase.from('flags').update({ resolved: true }).eq('need_id', needId));
}

// ---------- Pledges ----------

export async function createPledge({ needItemId, qty }) {
  const amount = Number(qty);
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Enter a whole number above 0');
  if (!(await currentUserId())) throw new Error('Please sign in to pledge');
  return unwrap(await supabase.rpc('create_pledge', { p_need_item_id: needItemId, p_qty: amount }));
}

// RLS only returns pledges for organisations this coordinator runs.
export async function listPendingPledges(orgId = null) {
  const rows = unwrap(
    await supabase.from('pledges').select(PLEDGE_SELECT).eq('status', 'pledged').order('created_at'),
  );
  return rows.map(flattenPledge).filter((p) => orgId === null || p.org.id === orgId);
}

export async function confirmPledge(pledgeId) {
  const pledge = unwrap(await supabase.rpc('confirm_pledge', { p_pledge_id: pledgeId }));
  return fetchPledge(pledge.id);
}

export async function rejectPledge(pledgeId) {
  const pledge = unwrap(await supabase.rpc('reject_pledge', { p_pledge_id: pledgeId }));
  return fetchPledge(pledge.id);
}

// ---------- Profiles ----------

export async function getProfile() {
  const userId = await currentUserId();
  if (!userId) return null;
  const profile = unwrap(await supabase.from('profiles').select('*').eq('id', userId).single());
  const pledges = unwrap(
    await supabase
      .from('pledges')
      .select(PLEDGE_SELECT)
      .eq('helper_id', userId)
      .order('created_at', { ascending: false }),
  ).map(flattenPledge);
  return {
    ...profile,
    confirmed: pledges.filter((p) => p.status === 'confirmed'),
    onTheWay: pledges.filter((p) => p.status === 'pledged'),
    rejected: pledges.filter((p) => p.status === 'rejected'),
  };
}

// ---------- Login ----------

export async function getCurrentProfile() {
  const userId = await currentUserId();
  if (!userId) return null;
  return unwrap(await supabase.from('profiles').select('*').eq('id', userId).maybeSingle());
}

export function onAuthChange(callback) {
  const { data } = supabase.auth.onAuthStateChange(() => callback());
  return () => data.subscription.unsubscribe();
}

export async function signIn(email, password) {
  unwrap(await supabase.auth.signInWithPassword({ email, password }));
}

export async function signUp(email, password, name) {
  return unwrap(await supabase.auth.signUp({ email, password, options: { data: { name } } }));
}

export async function signOut() {
  unwrap(await supabase.auth.signOut());
}

// ---------- Realtime ----------

// Calls `callback` whenever a need or item changes in the database
// (for example a coordinator confirms a pledge in another window).
export function subscribeToChanges(callback) {
  const channel = supabase
    .channel(`need-changes-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'need_items' }, callback)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'needs' }, callback)
    .subscribe();
  return () => supabase.removeChannel(channel);
}
