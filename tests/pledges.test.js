import { describe, it, expect } from 'vitest';
import { remainingGap, validatePledgeQty, isNeedFulfilled } from '../src/lib/pledges.js';

describe('remainingGap', () => {
  it('subtracts confirmed and on-the-way quantities', () => {
    expect(remainingGap({ qty_required: 30, qty_confirmed: 6 }, 4)).toBe(20);
  });

  it('never goes below zero', () => {
    expect(remainingGap({ qty_required: 10, qty_confirmed: 8 }, 5)).toBe(0);
  });
});

describe('validatePledgeQty', () => {
  it('allows a pledge up to the remaining gap', () => {
    expect(validatePledgeQty(20, 20, 'pcs')).toBe(null);
    expect(validatePledgeQty('3', 20, 'pcs')).toBe(null);
  });

  it('blocks over-pledging', () => {
    expect(validatePledgeQty(21, 20, 'pcs')).toBe('Only 20 pcs still needed');
  });

  it('blocks pledges on a fully pledged item', () => {
    expect(validatePledgeQty(1, 0, 'pcs')).toBe('This item is already fully pledged');
  });

  it('blocks zero, negative and decimal quantities', () => {
    expect(validatePledgeQty(0, 10)).toMatch(/whole number/);
    expect(validatePledgeQty(-2, 10)).toMatch(/whole number/);
    expect(validatePledgeQty(1.5, 10)).toMatch(/whole number/);
    expect(validatePledgeQty('abc', 10)).toMatch(/whole number/);
  });
});

describe('isNeedFulfilled', () => {
  it('is true only when every item is fully confirmed', () => {
    expect(isNeedFulfilled([{ qty_required: 5, qty_confirmed: 5 }, { qty_required: 2, qty_confirmed: 3 }])).toBe(true);
    expect(isNeedFulfilled([{ qty_required: 5, qty_confirmed: 5 }, { qty_required: 2, qty_confirmed: 1 }])).toBe(false);
  });

  it('ignores zero-required items and is false for an empty list', () => {
    expect(isNeedFulfilled([{ qty_required: 0, qty_confirmed: 0 }, { qty_required: 1, qty_confirmed: 1 }])).toBe(true);
    expect(isNeedFulfilled([])).toBe(false);
  });
});
