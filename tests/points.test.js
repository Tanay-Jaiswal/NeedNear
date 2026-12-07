import { describe, it, expect } from 'vitest';
import { pointsForDelivery, bundleSize } from '../src/lib/points.js';

describe('pointsForDelivery', () => {
  it('gives 10 points per piece for countable goods', () => {
    expect(pointsForDelivery({ type: 'goods', qty: 5, unit: 'pcs' })).toBe(50);
  });

  it('groups kg and litres in bundles of 5, rounding up', () => {
    expect(bundleSize('kg')).toBe(5);
    expect(pointsForDelivery({ type: 'goods', qty: 10, unit: 'kg' })).toBe(20);
    expect(pointsForDelivery({ type: 'goods', qty: 12, unit: 'kg' })).toBe(30);
    expect(pointsForDelivery({ type: 'goods', qty: 1, unit: 'litres' })).toBe(10);
  });

  it('gives 50 points per volunteer hour', () => {
    expect(pointsForDelivery({ type: 'hours', qty: 3, unit: 'hours' })).toBe(150);
  });

  it('doubles points for SOS needs', () => {
    expect(pointsForDelivery({ type: 'goods', qty: 5, unit: 'pcs', isSos: true })).toBe(100);
    expect(pointsForDelivery({ type: 'hours', qty: 2, unit: 'hours', isSos: true })).toBe(200);
  });

  it('gives 0 for zero or invalid quantities', () => {
    expect(pointsForDelivery({ type: 'goods', qty: 0, unit: 'pcs' })).toBe(0);
    expect(pointsForDelivery({ type: 'goods', qty: -3, unit: 'pcs' })).toBe(0);
  });
});
