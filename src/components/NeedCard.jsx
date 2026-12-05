import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import UrgencyBadge from './UrgencyBadge.jsx';
import { formatDistance } from '../lib/distance.js';

export default function NeedCard({ need }) {
  return (
    <Link
      to={`/needs/${need.id}`}
      className="block rounded-lg border border-slate-200 bg-white p-3 shadow-sm hover:border-teal-400 focus:outline-2 focus:outline-teal-600"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold leading-snug">
          {need.is_sos && <AlertTriangle size={14} className="mr-1 inline text-red-600" aria-label="SOS" />}
          {need.title}
        </h3>
        <UrgencyBadge urgency={need.urgency} />
      </div>
      <p className="mt-0.5 text-sm text-slate-500">
        {need.org.name} · {formatDistance(need.distanceKm)}
      </p>
      <p className="mt-1.5 text-sm text-slate-700">{need.urgency.reasonText}</p>
    </Link>
  );
}
