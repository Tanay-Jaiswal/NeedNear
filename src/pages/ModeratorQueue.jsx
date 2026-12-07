import { useCallback, useEffect, useState } from 'react';
import { listFlaggedNeeds, resolveFlaggedNeed, listOrganizations, setOrganizationVerification } from '../lib/api.js';
import { useRole } from '../lib/role.jsx';
import DemoBadge from '../components/DemoBadge.jsx';

const VERIFICATION_LABELS = { pending: 'Pending', demo_verified: 'Verified (demo)', rejected: 'Rejected' };

// Moderator reviews needs the automatic check flagged, and approves organisations.
export default function ModeratorQueue() {
  const { role } = useRole();
  const [needs, setNeeds] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    listFlaggedNeeds().then(setNeeds);
    listOrganizations().then(setOrgs);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (role !== 'moderator') {
    return <p className="p-4">Switch to the <strong>Moderator</strong> role to see the review queue.</p>;
  }

  async function decide(need, approve) {
    try {
      await resolveFlaggedNeed(need.id, approve);
      setMessage(approve ? `Approved "${need.title}". It is now on the map.` : `Rejected "${need.title}".`);
    } catch (err) {
      setMessage(err.message);
    }
    load();
  }

  async function verify(org, status) {
    await setOrganizationVerification(org.id, status);
    load();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-xl font-bold">Moderator queue</h1>
      {message && (
        <p className="mt-2 rounded bg-green-50 p-2 text-sm text-green-800" role="status">
          {message}
        </p>
      )}

      <h2 className="mt-4 text-sm font-semibold text-slate-600">
        {needs ? `${needs.length} flagged needs to review` : 'Loading…'}
      </h2>
      {needs && needs.length === 0 && (
        <p className="mt-2 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
          Nothing flagged right now.
        </p>
      )}
      <ul className="mt-2 space-y-2">
        {needs?.map((need) => (
          <li key={need.id} className="rounded-lg border border-orange-200 bg-white p-3">
            <p className="font-semibold">{need.title}</p>
            <p className="text-sm text-slate-600">
              {need.org.name} · {need.items.map((i) => `${i.qty_required} ${i.unit} ${i.name}`).join(', ')}
            </p>
            <ul className="mt-2 list-disc pl-5 text-sm text-orange-900">
              {need.flags.map((f) => (
                <li key={f.id}>{f.reason}</li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => decide(need, true)}
                className="rounded-md bg-green-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-800"
              >
                Approve and publish
              </button>
              <button
                type="button"
                onClick={() => decide(need, false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100"
              >
                Reject
              </button>
            </div>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-600">
        Organisations <DemoBadge>Verification is a demo label: no documents are checked</DemoBadge>
      </h2>
      <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {orgs.map((org) => (
          <li key={org.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
            <span>
              {org.name} <span className="text-slate-500">· {VERIFICATION_LABELS[org.verification_status]}</span>
            </span>
            <span className="flex gap-2">
              {org.verification_status !== 'demo_verified' && (
                <button type="button" onClick={() => verify(org, 'demo_verified')} className="text-teal-700 underline">
                  Approve
                </button>
              )}
              {org.verification_status !== 'rejected' && (
                <button type="button" onClick={() => verify(org, 'rejected')} className="text-slate-600 underline">
                  Reject
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
