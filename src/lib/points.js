// Impact points. Points are given ONLY when the organisation confirms it received
// the help (never on a pledge). This file is pure logic, so it is easy to test.
//
// Rules (documented in README):
// - Goods: 10 points per "bundle". A bundle depends on the unit:
//     loose quantities (kg, litres): 5 per bundle   e.g. 12 kg rice = 3 bundles = 30 pts
//     sheets: 10 per bundle                          e.g. 25 sheets = 3 bundles = 30 pts
//     everything else (pcs, packs, kits, ...): 1 per bundle
//   Partial bundles round UP, so any confirmed delivery earns at least 10 points.
// - Volunteer hours: 50 points per hour.
// - SOS needs: points x2.

export const POINTS_PER_BUNDLE = 10;
export const POINTS_PER_HOUR = 50;
export const SOS_MULTIPLIER = 2;

const BUNDLE_SIZE_BY_UNIT = { kg: 5, litres: 5, sheets: 10 };

export function bundleSize(unit) {
  return BUNDLE_SIZE_BY_UNIT[unit] || 1;
}

export function pointsForDelivery({ type, qty, unit, isSos = false }) {
  if (!(qty > 0)) return 0;
  let points;
  if (type === 'hours') {
    points = qty * POINTS_PER_HOUR;
  } else {
    points = Math.ceil(qty / bundleSize(unit)) * POINTS_PER_BUNDLE;
  }
  return isSos ? points * SOS_MULTIPLIER : points;
}
