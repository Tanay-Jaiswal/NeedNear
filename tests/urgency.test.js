import { describe, it, expect } from 'vitest';
import {
  calculateUrgency,
  gapFactor,
  deadlineFactor,
  peopleFactor,
  urgencyLevel,
  daysUntil,
} from '../src/lib/urgency.js';

const NOW = new Date('2026-12-01T10:00:00Z');
const inDays = (d) => new Date(NOW.getTime() + d * 24 * 60 * 60 * 1000).toISOString();

function makeNeed(overrides = {}) {
  return {
    category: 'clothing',
    deadline: inDays(10),
    people_affected: 0,
    is_sos: false,
    items: [{ name: 'Blankets', qty_required: 10, qty_confirmed: 0, perishable: false }],
    ...overrides,
  };
}

describe('gapFactor', () => {
  it('is 1 when nothing is confirmed and 0 when everything is', () => {
    expect(gapFactor([{ qty_required: 10, qty_confirmed: 0 }])).toBe(1);
    expect(gapFactor([{ qty_required: 10, qty_confirmed: 10 }])).toBe(0);
  });

  it('averages over items', () => {
    const items = [
      { qty_required: 10, qty_confirmed: 0 }, // gap 1
      { qty_required: 4, qty_confirmed: 2 }, // gap 0.5
    ];
    expect(gapFactor(items)).toBe(0.75);
  });

  it('ignores items with zero required (no divide by zero)', () => {
    const items = [
      { qty_required: 0, qty_confirmed: 0 },
      { qty_required: 10, qty_confirmed: 5 },
    ];
    expect(gapFactor(items)).toBe(0.5);
    expect(gapFactor([{ qty_required: 0, qty_confirmed: 0 }])).toBe(0);
    expect(gapFactor([])).toBe(0);
  });

  it('never goes below 0 when more than required is confirmed', () => {
    expect(gapFactor([{ qty_required: 5, qty_confirmed: 8 }])).toBe(0);
  });
});

describe('deadlineFactor', () => {
  it('follows the brief bands', () => {
    expect(deadlineFactor(0.5)).toBe(1);
    expect(deadlineFactor(1)).toBe(1);
    expect(deadlineFactor(2)).toBe(0.7);
    expect(deadlineFactor(3)).toBe(0.7);
    expect(deadlineFactor(5)).toBe(0.4);
    expect(deadlineFactor(7)).toBe(0.4);
    expect(deadlineFactor(8)).toBe(0.1);
  });

  it('treats a past deadline as most urgent and no deadline as 0.1', () => {
    expect(deadlineFactor(-2)).toBe(1);
    expect(deadlineFactor(null)).toBe(0.1);
    expect(daysUntil(null, NOW)).toBe(null);
  });
});

describe('peopleFactor', () => {
  it('caps at 1 and handles missing values', () => {
    expect(peopleFactor(35)).toBe(0.35);
    expect(peopleFactor(250)).toBe(1);
    expect(peopleFactor(null)).toBe(0);
    expect(peopleFactor(-5)).toBe(0);
  });
});

describe('urgencyLevel', () => {
  it('maps scores to colour bands', () => {
    expect(urgencyLevel(75).color).toBe('red');
    expect(urgencyLevel(74).color).toBe('orange');
    expect(urgencyLevel(50).color).toBe('orange');
    expect(urgencyLevel(49).color).toBe('yellow');
    expect(urgencyLevel(25).color).toBe('yellow');
    expect(urgencyLevel(24).color).toBe('green');
  });
});

describe('calculateUrgency', () => {
  it('computes the formula for a typical need', () => {
    // gap 1 (0.40) + deadline in 2 days 0.7 (0.21) + 35 people (0.0525) + not perishable (0)
    const need = makeNeed({ deadline: inDays(2), people_affected: 35 });
    expect(calculateUrgency(need, NOW).score).toBe(66);
  });

  it('gives the maximum 100 when every factor is 1', () => {
    const need = makeNeed({
      category: 'food',
      deadline: inDays(0.5),
      people_affected: 100,
    });
    const result = calculateUrgency(need, NOW);
    expect(result.score).toBe(100);
    expect(result.level.color).toBe('red');
  });

  it('counts a past deadline as urgent and says so', () => {
    const need = makeNeed({ deadline: inDays(-1) });
    const result = calculateUrgency(need, NOW);
    expect(result.factors.deadline).toBe(1);
    expect(result.reasons).toContain('deadline has passed');
  });

  it('raises SOS needs to at least 90', () => {
    const calm = makeNeed({ deadline: inDays(30), items: [{ name: 'Books', qty_required: 10, qty_confirmed: 9 }] });
    expect(calculateUrgency(calm, NOW).score).toBeLessThan(90);
    const sos = { ...calm, is_sos: true };
    const result = calculateUrgency(sos, NOW);
    expect(result.score).toBe(90);
    expect(result.reasons[0]).toBe('SOS raised by the organisation');
  });

  it('keeps an SOS score above 90 if the formula is already higher', () => {
    const need = makeNeed({ category: 'food', deadline: inDays(0.5), people_affected: 100, is_sos: true });
    expect(calculateUrgency(need, NOW).score).toBe(100);
  });

  it('scores 0 when all items are fully confirmed, even if SOS', () => {
    const need = makeNeed({
      is_sos: true,
      deadline: inDays(0.5),
      items: [
        { name: 'Blankets', qty_required: 10, qty_confirmed: 10 },
        { name: 'Rice', qty_required: 5, qty_confirmed: 6 },
      ],
    });
    const result = calculateUrgency(need, NOW);
    expect(result.score).toBe(0);
    expect(result.level.color).toBe('green');
  });

  it('does not crash when every item has zero required', () => {
    const need = makeNeed({ items: [{ name: 'Nothing', qty_required: 0, qty_confirmed: 0 }] });
    const result = calculateUrgency(need, NOW);
    expect(Number.isFinite(result.score)).toBe(true);
    expect(result.factors.gap).toBe(0);
  });

  it('treats an item marked perishable as perishable even outside food/medicine', () => {
    const need = makeNeed({ items: [{ name: 'Milk', qty_required: 10, qty_confirmed: 0, perishable: true }] });
    expect(calculateUrgency(need, NOW).factors.perishable).toBe(1);
  });

  it('explains the score in plain words', () => {
    const need = makeNeed({
      deadline: inDays(2),
      items: [{ name: 'Blankets', qty_required: 30, qty_confirmed: 9 }],
    });
    const result = calculateUrgency(need, NOW);
    expect(result.reasons).toContain('deadline in 2 days');
    expect(result.reasons).toContain('70% of blankets still missing');
    expect(result.reasonText.startsWith(result.level.label + ':')).toBe(true);
  });
});
