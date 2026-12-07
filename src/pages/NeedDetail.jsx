import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Building2 } from 'lucide-react';
import { getNeed, subscribeToChanges } from '../lib/api.js';
import { WEIGHTS } from '../lib/urgency.js';
import { formatDistance } from '../lib/distance.js';
import { useRole } from '../lib/role.jsx';
import UrgencyBadge from '../components/UrgencyBadge.jsx';
import ItemProgress from '../components/ItemProgress.jsx';
import PledgeDialog from '../components/PledgeDialog.jsx';
import DemoBadge from '../components/DemoBadge.jsx';

const FACTOR_LABELS = {
  gap: 'Still missing',
  deadline: 'Deadline closeness',
  people: 'People affected',
  perishable: 'Food or medicine',
};

export default function NeedDetail() {
  const { id } = useParams();
  const { role } = useRole();
  const [need, setNeed] = useState(undefined);
  const [pledgeItem, setPledgeItem] = useState(null);
  const [message, setMessage] = useState('');

  const load = useCallback(() => getNeed(id).then(setNeed), [id]);
  useEffect(() => {
    load();
    // Live update: progress bars and score refresh when a pledge is confirmed elsewhere.
    return subscribeToChanges(load);
  }, [load]);

  if (need === undefined) return <p className="p-4">Loading…</p>;
  if (need === null)
    return (
      <p className="p-4">
        Need not found. <Link to="/" className="text-teal-700 underline">Back to map</Link>
      </p>
    );

  const deadline = new Date(need.deadline);

  function handlePledged() {
    setPledgeItem(null);
    setMessage('Thanks! Your pledge is now “on the way”. It counts once the organisation confirms receipt.');
    load();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-teal-700 hover:underline">
        <ArrowLeft size={16} /> Back to map
      </Link>

      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="text-xl font-bold">
            {need.is_sos && <AlertTriangle size={18} className="mr-1 inline text-red-600" aria-label="SOS" />}
            {need.title}
          </h1>
          <UrgencyBadge urgency={need.urgency} />
        </div>
        {need.status === 'fulfilled' && (
          <p className="mt-2 rounded bg-green-50 p-2 text-sm font-medium text-green-800">
            Fulfilled: every item has been confirmed received. Thank you, helpers!
          </p>
        )}
        <p className="mt-1 text-sm text-slate-600">
          Deadline: {deadline.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
          {need.people_affected} people affected
        </p>

        <div className="mt-3 rounded-md bg-slate-50 p-3">
          <p className="font-medium">Why this score: {need.urgency.reasonText}</p>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
            {Object.keys(WEIGHTS).map((key) => (
              <li key={key}>
                {FACTOR_LABELS[key]}: {need.urgency.factors[key].toFixed(2)} × {WEIGHTS[key]}
              </li>
            ))}
            {need.is_sos && <li className="col-span-2">SOS: score raised to at least 90</li>}
          </ul>
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Items</h2>
        <p className="text-xs text-slate-500">
          <span className="mr-1 inline-block h-2 w-3 rounded bg-green-600" /> confirmed received
          <span className="ml-3 mr-1 inline-block h-2 w-3 rounded bg-sky-300" /> pledged, on the way
        </p>
        {message && <p className="mt-2 rounded bg-green-50 p-2 text-sm text-green-800">{message}</p>}
        <div className="divide-y divide-slate-100">
          {need.items.map((item) => (
            <ItemProgress
              key={item.id}
              item={item}
              action={
                role === 'helper' &&
                need.status === 'open' &&
                (item.remaining > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMessage('');
                      setPledgeItem(item);
                    }}
                    className="rounded-md bg-teal-700 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Pledge
                  </button>
                ) : (
                  <span className="text-slate-500">Fully pledged</span>
                ))
              }
            />
          ))}
        </div>
        {role === 'visitor' && (
          <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-600">
            <Link to="/login" className="text-teal-700 underline">
              Sign in
            </Link>{' '}
            to pledge.
          </p>
        )}
        {role !== 'helper' && role !== 'visitor' && (
          <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-600">
            You are viewing as <strong>{role}</strong>. Switch to Helper to pledge.{' '}
            {role === 'coordinator' && (
              <>
                Confirm deliveries on the{' '}
                <Link to="/coordinator" className="text-teal-700 underline">
                  coordinator dashboard
                </Link>
                .
              </>
            )}
            {role === 'moderator' && 'The moderator queue comes in a later milestone.'}
          </p>
        )}
      </div>

      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="flex items-center gap-1.5 font-semibold">
          <Building2 size={16} /> {need.org.name}
        </h2>
        <p className="text-sm text-slate-600">
          {need.org.type} · {need.org.address} · {formatDistance(need.distanceKm)} from you
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <DemoBadge>Verification: demo</DemoBadge>
          <DemoBadge>Fictional organisation</DemoBadge>
        </div>
      </div>

      {pledgeItem && <PledgeDialog item={pledgeItem} onClose={() => setPledgeItem(null)} onPledged={handlePledged} />}
    </div>
  );
}
