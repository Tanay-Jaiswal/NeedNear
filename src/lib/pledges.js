// Pure rules for pledges. api.js uses these, and tests check them.

// How much of an item can still be pledged:
// required - confirmed - pledges that are still on the way. Never below 0.
export function remainingGap(item, onTheWayQty = 0) {
  return Math.max(item.qty_required - item.qty_confirmed - onTheWayQty, 0);
}

// Returns an error message, or null if the pledge is allowed.
export function validatePledgeQty(qty, remaining, unit = '') {
  const amount = Number(qty);
  if (!Number.isInteger(amount) || amount <= 0) return 'Enter a whole number above 0';
  if (remaining <= 0) return 'This item is already fully pledged';
  if (amount > remaining) return `Only ${remaining} ${unit} still needed`.trim();
  return null;
}

// A need is fulfilled when every item that needs something is fully confirmed.
export function isNeedFulfilled(items) {
  const valid = items.filter((item) => item.qty_required > 0);
  return valid.length > 0 && valid.every((item) => item.qty_confirmed >= item.qty_required);
}
