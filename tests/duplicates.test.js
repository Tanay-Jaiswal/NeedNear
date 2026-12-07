import { describe, it, expect } from 'vitest';
import { itemTokens, itemsMatch, itemOverlap, findDuplicates, findRedFlags, checkNeed } from '../src/lib/duplicates.js';

const NOW = new Date('2026-12-07T10:00:00Z');
const daysAgo = (d) => new Date(NOW.getTime() - d * 86400000).toISOString();
const shelter = { id: 'org-1', lat: 12.9719, lng: 79.1378, verification_status: 'demo_verified' };
const nextDoor = { id: 'org-x', lat: 12.9729, lng: 79.1378, verification_status: 'demo_verified' }; // ~110 m
const farAway = { id: 'org-y', lat: 12.9394, lng: 79.1567, verification_status: 'demo_verified' }; // ~4 km

function need(overrides = {}) {
  return {
    id: 'new',
    org_id: shelter.id,
    org: shelter,
    title: 'New need',
    category: 'clothing',
    status: 'open',
    created_at: NOW.toISOString(),
    deadline: null,
    items: [{ name: 'Blankets', qty_required: 20, unit: 'pcs' }],
    ...overrides,
  };
}

const existing = need({
  id: 'need-1',
  title: 'Blankets for cold nights',
  created_at: daysAgo(3),
  items: [
    { name: 'Blankets', qty_required: 30, unit: 'pcs' },
    { name: 'Mats', qty_required: 20, unit: 'pcs' },
  ],
});

describe('item name matching', () => {
  it('normalises case, punctuation and plurals', () => {
    expect(itemTokens('Woollen Blankets!')).toEqual(['woollen', 'blanket']);
  });

  it('maps Hinglish synonyms', () => {
    expect(itemsMatch('kambal', 'Blankets')).toBe(true);
    expect(itemsMatch('chawal', 'Rice')).toBe(true);
  });

  it('matches a short name inside a longer one', () => {
    expect(itemsMatch('dal', 'Toor dal')).toBe(true);
    expect(itemsMatch('Rice', 'Blankets')).toBe(false);
  });

  it('computes overlap over the smaller list', () => {
    expect(itemOverlap([{ name: 'kambal' }], existing.items)).toBe(1);
    expect(itemOverlap([{ name: 'Rice' }, { name: 'Mats' }], existing.items)).toBe(0.5);
    expect(itemOverlap([], existing.items)).toBe(0);
  });
});

describe('findDuplicates', () => {
  it('flags same org + same items + recent', () => {
    const result = findDuplicates(need({ items: [{ name: 'kambal', qty_required: 20, unit: 'pcs' }] }), [existing]);
    expect(result).toHaveLength(1);
    expect(result[0].reason).toMatch(/same organisation/);
  });

  it('flags a different org within 300 m', () => {
    const result = findDuplicates(need({ org_id: nextDoor.id, org: nextDoor }), [existing]);
    expect(result).toHaveLength(1);
    expect(result[0].reason).toMatch(/m away/);
  });

  it('does not flag a different org far away', () => {
    expect(findDuplicates(need({ org_id: farAway.id, org: farAway }), [existing])).toHaveLength(0);
  });

  it('does not flag when items are different', () => {
    expect(findDuplicates(need({ items: [{ name: 'Rice', qty_required: 5, unit: 'kg' }] }), [existing])).toHaveLength(0);
  });

  it('does not flag when the other need is older than 14 days', () => {
    expect(findDuplicates(need(), [{ ...existing, created_at: daysAgo(15) }])).toHaveLength(0);
  });

  it('ignores needs that are not open (fulfilled, closed, flagged)', () => {
    expect(findDuplicates(need(), [{ ...existing, status: 'fulfilled' }])).toHaveLength(0);
  });
});

describe('findRedFlags', () => {
  it('flags quantities above the category limit', () => {
    const reasons = findRedFlags(need({ items: [{ name: 'Blankets', qty_required: 5000, unit: 'pcs' }] }), shelter, NOW);
    expect(reasons[0]).toMatch(/Very large quantity/);
  });

  it('flags money-only needs from unverified organisations only', () => {
    const moneyNeed = need({ category: 'food', items: [{ name: 'Donation', qty_required: 50000, unit: 'INR' }] });
    expect(findRedFlags(moneyNeed, { ...shelter, verification_status: 'pending' }, NOW).join(' ')).toMatch(/only for money/);
    expect(findRedFlags(moneyNeed, shelter, NOW).join(' ')).not.toMatch(/only for money/);
  });

  it('flags a past deadline', () => {
    expect(findRedFlags(need({ deadline: daysAgo(1) }), shelter, NOW)).toContain('Deadline is already in the past');
  });

  it('has no flags for a normal need', () => {
    expect(findRedFlags(need({ deadline: '2026-12-10T00:00:00Z' }), shelter, NOW)).toEqual([]);
  });
});

describe('checkNeed', () => {
  it('combines duplicate and red-flag reasons', () => {
    const result = checkNeed(need({ deadline: daysAgo(1) }), { existingNeeds: [existing], now: NOW });
    expect(result.flagged).toBe(true);
    expect(result.reasons).toHaveLength(2);
  });

  it('passes a clean need', () => {
    const clean = need({ items: [{ name: 'Rice', qty_required: 50, unit: 'kg' }], category: 'food' });
    expect(checkNeed(clean, { existingNeeds: [existing], now: NOW })).toMatchObject({ flagged: false, reasons: [] });
  });
});
