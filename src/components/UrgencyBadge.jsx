// Coloured score chip. Colour comes from urgencyLevel() in lib/urgency.js.
const STYLES = {
  red: 'bg-red-100 text-red-800 border-red-300',
  orange: 'bg-orange-100 text-orange-800 border-orange-300',
  yellow: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  green: 'bg-green-100 text-green-800 border-green-300',
};

export default function UrgencyBadge({ urgency }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${STYLES[urgency.level.color]}`}
    >
      {urgency.level.label} · {urgency.score}
    </span>
  );
}
