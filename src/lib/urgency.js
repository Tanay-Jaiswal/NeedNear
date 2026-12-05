// Urgency score (0-100) for a need, following docs/knowledge-brief.md section 10.
//
//   gap        = 1 - confirmed/required          (0..1, averaged over items)
//   deadline   = 1 if <=1 day, 0.7 if <=3, 0.4 if <=7, 0.1 otherwise
//   people     = min(people_affected / 100, 1)
//   perishable = 1 if any item is food or medicine, else 0
//   score = round(100 * (0.40*gap + 0.30*deadline + 0.15*people + 0.15*perishable))
//   SOS need -> score = max(score, 90)
//
// Edge-case rules we chose (explain these to judges):
// - Items with qty_required <= 0 are ignored when averaging the gap.
// - A deadline that has already passed counts as "<= 1 day" (factor 1).
// - No deadline counts as "otherwise" (factor 0.1).
// - A need where every item is fully confirmed scores 0, even if SOS,
//   because nothing is missing any more.
//
// Everything here is a pure function: same input -> same output, no network,
// no storage. That is what makes it easy to unit test.

const DAY_MS = 24 * 60 * 60 * 1000;

export const WEIGHTS = { gap: 0.4, deadline: 0.3, people: 0.15, perishable: 0.15 };

const PERISHABLE_CATEGORIES = ['food', 'medicine'];

function clamp01(x) {
  return Math.min(Math.max(x, 0), 1);
}

// Share of a single item that is still missing (0 = fully confirmed, 1 = nothing yet).
export function itemGap(item) {
  if (!(item.qty_required > 0)) return 0;
  return clamp01(1 - (item.qty_confirmed || 0) / item.qty_required);
}

// Average missing share across all items that actually require something.
export function gapFactor(items = []) {
  const valid = items.filter((item) => item.qty_required > 0);
  if (valid.length === 0) return 0;
  const total = valid.reduce((sum, item) => sum + itemGap(item), 0);
  return total / valid.length;
}

// Days from `now` until the deadline. Negative = deadline has passed. null = no deadline.
export function daysUntil(deadline, now = new Date()) {
  if (!deadline) return null;
  return (new Date(deadline).getTime() - new Date(now).getTime()) / DAY_MS;
}

export function deadlineFactor(days) {
  if (days === null || days === undefined) return 0.1;
  if (days <= 1) return 1;
  if (days <= 3) return 0.7;
  if (days <= 7) return 0.4;
  return 0.1;
}

export function peopleFactor(peopleAffected) {
  if (!(peopleAffected > 0)) return 0;
  return Math.min(peopleAffected / 100, 1);
}

export function perishableFactor(need) {
  const items = need.items || [];
  const perishable =
    PERISHABLE_CATEGORIES.includes(need.category) || items.some((item) => item.perishable);
  return perishable ? 1 : 0;
}

export function isFullyConfirmed(items = []) {
  const valid = items.filter((item) => item.qty_required > 0);
  return valid.length > 0 && valid.every((item) => (item.qty_confirmed || 0) >= item.qty_required);
}

// Colour bands from the brief: >=75 red, 50-74 orange, 25-49 yellow, <25 green.
export function urgencyLevel(score) {
  if (score >= 75) return { label: 'High', color: 'red', hex: '#dc2626' };
  if (score >= 50) return { label: 'Medium', color: 'orange', hex: '#ea580c' };
  if (score >= 25) return { label: 'Low', color: 'yellow', hex: '#ca8a04' };
  return { label: 'Very low', color: 'green', hex: '#16a34a' };
}

function describeDeadline(days) {
  if (days < 0) return 'deadline has passed';
  if (days <= 1) return 'deadline within 1 day';
  return `deadline in ${Math.ceil(days)} days`;
}

// Main function. Returns the score plus everything needed to explain it.
export function calculateUrgency(need, now = new Date()) {
  const items = need.items || [];

  if (isFullyConfirmed(items)) {
    return {
      score: 0,
      level: urgencyLevel(0),
      factors: { gap: 0, deadline: 0, people: 0, perishable: 0, sos: false },
      reasons: ['all items confirmed received'],
      reasonText: 'Done: all items confirmed received',
    };
  }

  const days = daysUntil(need.deadline, now);
  const factors = {
    gap: gapFactor(items),
    deadline: deadlineFactor(days),
    people: peopleFactor(need.people_affected),
    perishable: perishableFactor(need),
    sos: Boolean(need.is_sos),
  };

  const weighted =
    WEIGHTS.gap * factors.gap +
    WEIGHTS.deadline * factors.deadline +
    WEIGHTS.people * factors.people +
    WEIGHTS.perishable * factors.perishable;

  // toFixed avoids floating point noise like 0.49999999 before rounding
  let score = Math.round(Number((100 * weighted).toFixed(6)));
  if (factors.sos) score = Math.max(score, 90);

  // Plain-language reasons, most important first.
  const reasons = [];
  if (factors.sos) reasons.push('SOS raised by the organisation');
  if (days !== null && factors.deadline >= 0.4) reasons.push(describeDeadline(days));

  const worstItem = items
    .filter((item) => item.qty_required > 0)
    .sort((a, b) => itemGap(b) - itemGap(a))[0];
  if (worstItem && itemGap(worstItem) > 0) {
    const pct = Math.round(itemGap(worstItem) * 100);
    reasons.push(`${pct}% of ${worstItem.name.toLowerCase()} still missing`);
  }

  if (factors.people >= 0.25) reasons.push(`${need.people_affected} people affected`);
  if (factors.perishable) reasons.push('food or medicine');

  const level = urgencyLevel(score);
  return {
    score,
    level,
    factors,
    reasons,
    reasonText: `${level.label}: ${reasons.slice(0, 3).join(', ') || 'no strong urgency signals'}`,
  };
}
