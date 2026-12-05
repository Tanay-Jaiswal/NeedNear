import { describe, it, expect } from 'vitest';
import { haversineKm, isWithinKm, formatDistance } from '../src/lib/distance.js';

const vellore = { lat: 12.9165, lng: 79.1325 };

describe('haversineKm', () => {
  it('is 0 for the same point', () => {
    expect(haversineKm(vellore, vellore)).toBe(0);
  });

  it('gives about 111.2 km for one degree of latitude', () => {
    const a = { lat: 12, lng: 79 };
    const b = { lat: 13, lng: 79 };
    expect(haversineKm(a, b)).toBeCloseTo(111.19, 1);
  });

  it('is the same in both directions', () => {
    const other = { lat: 12.9719, lng: 79.1378 };
    expect(haversineKm(vellore, other)).toBeCloseTo(haversineKm(other, vellore), 10);
  });

  it('shrinks east-west distance away from the equator', () => {
    const atEquator = haversineKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 });
    const at60 = haversineKm({ lat: 60, lng: 0 }, { lat: 60, lng: 1 });
    expect(at60).toBeCloseTo(atEquator / 2, 0);
  });
});

describe('isWithinKm', () => {
  const near = { lat: 12.93, lng: 79.14 }; // about 1.7 km away
  const far = { lat: 12.9441, lng: 78.8724 }; // about 28 km away

  it('filters by radius', () => {
    expect(isWithinKm(vellore, near, 5)).toBe(true);
    expect(isWithinKm(vellore, far, 5)).toBe(false);
  });

  it('treats null as no limit', () => {
    expect(isWithinKm(vellore, far, null)).toBe(true);
  });
});

describe('formatDistance', () => {
  it('uses metres under 1 km and km above', () => {
    expect(formatDistance(0.35)).toBe('350 m');
    expect(formatDistance(2.44)).toBe('2.4 km');
  });
});
