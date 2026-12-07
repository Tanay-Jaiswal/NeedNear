import { describe, it, expect } from 'vitest';
import { validateParsedNeed, buildUserMessage } from '../src/lib/intake.js';

const good = {
  title: 'Blankets and dal for kids',
  category: 'food',
  deadline: '2026-12-11',
  people_affected: 35,
  items: [
    { name: 'Blankets', qty: 20, unit: 'pcs', perishable: false },
    { name: 'Dal', qty: 10, unit: 'KG', perishable: false },
  ],
  notes: '',
};
const text = 'need 20 kambal and 10 kg dal by friday, 35 kids';

describe('validateParsedNeed', () => {
  it('accepts a good reply and tidies units', () => {
    const result = validateParsedNeed(good, text);
    expect(result.ok).toBe(true);
    expect(result.need.items[1].unit).toBe('kg');
    expect(result.need.deadline).toBe('2026-12-11');
    expect(result.warnings).toEqual([]);
  });

  it('rejects bad shapes', () => {
    expect(validateParsedNeed(null, text).ok).toBe(false);
    expect(validateParsedNeed('hello', text).ok).toBe(false);
    expect(validateParsedNeed({ ...good, items: 'blankets' }, text).ok).toBe(false);
  });

  it('fails when no usable items remain', () => {
    const result = validateParsedNeed({ ...good, items: [{ name: '', qty: 5 }, { name: 'Rice', qty: 0 }] }, text);
    expect(result).toEqual({ ok: false, error: 'No usable items found in the message' });
  });

  it('clamps silly quantities and warns', () => {
    const result = validateParsedNeed({ ...good, items: [{ name: 'Rice', qty: 999999, unit: 'kg', perishable: false }] }, text);
    expect(result.need.items[0].qty).toBe(2000);
    expect(result.warnings[0]).toMatch(/too large/);
  });

  it('removes a deadline the message never mentioned', () => {
    const result = validateParsedNeed(good, 'need 20 blankets please');
    expect(result.need.deadline).toBe(null);
    expect(result.warnings[0]).toMatch(/no date/);
  });

  it('keeps a deadline for Hinglish time words', () => {
    expect(validateParsedNeed(good, 'kal tak kambal chahiye').need.deadline).toBe('2026-12-11');
  });

  it('removes an invalid deadline string', () => {
    const result = validateParsedNeed({ ...good, deadline: 'next friday' }, text);
    expect(result.need.deadline).toBe(null);
  });

  it('handles an unknown category and silly people counts', () => {
    const result = validateParsedNeed({ ...good, category: 'toys', people_affected: -4 }, text);
    expect(result.need.category).toBe(null);
    expect(result.need.people_affected).toBe(null);
    expect(result.warnings).toHaveLength(2);
  });
});

describe('buildUserMessage', () => {
  it('includes today so relative dates can be resolved', () => {
    expect(buildUserMessage('hi', '2026-12-07')).toContain("Today's date: 2026-12-07");
  });
});
