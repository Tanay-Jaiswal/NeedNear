import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award } from 'lucide-react';
import { getProfile } from '../lib/api.js';
import { POINTS_PER_BUNDLE, POINTS_PER_HOUR, SOS_MULTIPLIER } from '../lib/points.js';

function PledgeRow({ pledge, showPoints }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
      <span>
        {pledge.qty} {pledge.item.unit} of {pledge.item.name.toLowerCase()} for{' '}
        <Link to={`/needs/${pledge.need.id}`} className="text-teal-700 underline">
          {pledge.need.title}
        </Link>
      </span>
      {showPoints && <span className="font-semibold text-green-700">+{pledge.points_awarded} pts</span>}
    </li>
  );
}

export default function Profile() {
  const [profile, setProfile] = useState(undefined);

  useEffect(() => {
    getProfile().then(setProfile);
  }, []);

  if (profile === undefined) return <p className="p-4">Loading…</p>;
  if (profile === null)
    return (
      <p className="p-4">
        <Link to="/login" className="text-teal-700 underline">Sign in</Link> to see your profile.
      </p>
    );

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h1 className="text-xl font-bold">{profile.name}</h1>
        <p className="mt-2 flex items-center gap-2 text-2xl font-bold text-teal-700">
          <Award size={24} /> {profile.points} impact points
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Points come only from deliveries the organisation confirmed: {POINTS_PER_BUNDLE} per item bundle,{' '}
          {POINTS_PER_HOUR} per volunteer hour, ×{SOS_MULTIPLIER} for SOS needs.
        </p>
      </div>

      <section className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Confirmed by the organisation ({profile.confirmed.length})</h2>
        {profile.confirmed.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">Nothing confirmed yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {profile.confirmed.map((p) => (
              <PledgeRow key={p.id} pledge={p} showPoints />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">On the way, not counted yet ({profile.onTheWay.length})</h2>
        {profile.onTheWay.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">
            No open pledges. <Link to="/" className="text-teal-700 underline">Find a need</Link>
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {profile.onTheWay.map((p) => (
              <PledgeRow key={p.id} pledge={p} />
            ))}
          </ul>
        )}
      </section>

      {profile.rejected.length > 0 && (
        <section className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Not received ({profile.rejected.length})</h2>
          <ul className="divide-y divide-slate-100">
            {profile.rejected.map((p) => (
              <PledgeRow key={p.id} pledge={p} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
