// One item's progress: green = confirmed received, light blue = pledged / on the way.
export default function ItemProgress({ item, action }) {
  const confirmedPct = Math.min((item.qty_confirmed / item.qty_required) * 100, 100) || 0;
  const onTheWayPct = Math.min((item.qty_on_the_way / item.qty_required) * 100, 100 - confirmedPct) || 0;

  return (
    <div className="py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{item.name}</span>
        <span className="text-sm text-slate-600">
          {item.qty_confirmed}/{item.qty_required} {item.unit} confirmed
          {item.qty_on_the_way > 0 && <span className="text-sky-700"> · {item.qty_on_the_way} on the way</span>}
        </span>
      </div>
      <div
        className="mt-1.5 flex h-3 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label={`${item.name}: ${item.qty_confirmed} of ${item.qty_required} confirmed`}
        aria-valuemin={0}
        aria-valuemax={item.qty_required}
        aria-valuenow={item.qty_confirmed}
      >
        <div className="bg-green-600" style={{ width: `${confirmedPct}%` }} />
        <div className="bg-sky-300" style={{ width: `${onTheWayPct}%` }} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Still needed: {item.remaining} {item.unit}
          {item.perishable && ' · perishable'}
        </span>
        {action}
      </div>
    </div>
  );
}
