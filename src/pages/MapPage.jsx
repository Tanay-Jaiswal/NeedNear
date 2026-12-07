import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet';
import NeedPin from '../components/NeedPin.jsx';
import NeedCard from '../components/NeedCard.jsx';
import { listNeeds, getCategories, getDemoLocation, subscribeToChanges } from '../lib/api.js';

const DISTANCE_OPTIONS = [
  { value: '', label: 'Any distance' },
  { value: '2', label: 'Within 2 km' },
  { value: '5', label: 'Within 5 km' },
  { value: '10', label: 'Within 10 km' },
];

const LEGEND = [
  { label: 'High (75+)', hex: '#dc2626' },
  { label: 'Medium (50-74)', hex: '#ea580c' },
  { label: 'Low (25-49)', hex: '#ca8a04' },
  { label: 'Very low (<25)', hex: '#16a34a' },
];

export default function MapPage() {
  const [category, setCategory] = useState('all');
  const [maxKm, setMaxKm] = useState('');
  const [needs, setNeeds] = useState(null);
  const me = getDemoLocation();

  useEffect(() => {
    const load = () => listNeeds({ category, maxKm: maxKm === '' ? null : Number(maxKm) }).then(setNeeds);
    load();
    // Reload when data changes elsewhere (another window or another user).
    return subscribeToChanges(load);
  }, [category, maxKm]);

  // Count how many pins each organisation already has, to offset overlapping pins.
  const pinsPerOrg = {};

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="category" className="block text-xs font-medium text-slate-500">
            Category
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-0.5 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
          >
            <option value="all">All categories</option>
            {getCategories().map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="distance" className="block text-xs font-medium text-slate-500">
            Distance from you
          </label>
          <select
            id="distance"
            value={maxKm}
            onChange={(e) => setMaxKm(e.target.value)}
            className="mt-0.5 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
          >
            {DISTANCE_OPTIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs text-slate-500">Your location: {me.label}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
        <section aria-label="Map of needs">
          <div className="h-[45vh] overflow-hidden rounded-lg border border-slate-200 md:h-[70vh]">
            <MapContainer center={[me.lat, me.lng]} zoom={13} scrollWheelZoom>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <CircleMarker
                center={[me.lat, me.lng]}
                radius={6}
                pathOptions={{ color: '#0f766e', fillColor: '#ffffff', fillOpacity: 1, weight: 3 }}
              >
                <Tooltip>You (demo location)</Tooltip>
              </CircleMarker>
              {needs?.map((need) => {
                const offset = pinsPerOrg[need.org_id] || 0;
                pinsPerOrg[need.org_id] = offset + 1;
                return <NeedPin key={need.id} need={need} offset={offset} />;
              })}
            </MapContainer>
          </div>
          <ul className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600" aria-label="Urgency colour legend">
            {LEGEND.map((l) => (
              <li key={l.label} className="flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded-full" style={{ background: l.hex }} />
                {l.label}
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Needs sorted by urgency">
          <h2 className="mb-2 text-sm font-semibold text-slate-600">
            {needs ? `${needs.length} needs, most urgent first` : 'Loading needs…'}
          </h2>
          {needs && needs.length === 0 && (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              No needs match these filters. Try another category or a larger distance.
            </p>
          )}
          <div className="space-y-2 md:max-h-[70vh] md:overflow-y-auto md:pr-1">
            {needs?.map((need) => (
              <NeedCard key={need.id} need={need} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
