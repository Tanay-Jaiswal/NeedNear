import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { listPendingPledges, listOrganizations, confirmPledge, rejectPledge, USING_SUPABASE } from '../lib/api.js';
import { useRole } from '../lib/role.jsx';
import DemoBadge from '../components/DemoBadge.jsx';

// Coordinator confirms (or rejects) pledges when the help actually arrives.
// Confirming is the only action that moves progress bars and gives points.
export default function CoordinatorDashboard() {
  const { role } = useRole();
  const [orgs, setOrgs] = useState([]);
  const [orgId, setOrgId] = useState('all');
  const [pledges, setPledges] = useState(null);
  const [message, setMessage] = useState('');

  const load = useCallback(
    () => listPendingPledges(orgId === 'all' ? null : orgId).then(setPledges),
    [orgId],
  );

  useEffect(() => {
    listOrganizations().then(setOrgs);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (role !== 'coordinator') {
    return <p className="p-4">Switch the demo role to <strong>Coordinator</strong> to see this dashboard.</p>;
  }

  async function handle(action, pledge) {
    try {
      if (action === 'confirm') {
        const result = await confirmPledge(pledge.id);
        setMessage(
          `Confirmed ${result.qty} ${result.item.unit} of ${result.item.name.toLowerCase()}. ` +
            `${result.helper?.name ?? 'Helper'} earned ${result.points_awarded} points.`,
        );
      } else {
        await rejectPledge(pledge.id);
        setMessage(`Rejected the pledge of ${pledge.qty} ${pledge.item.unit}. No points given.`);
      }
    } catch (err) {
      setMessage(err.message);
    }
    load();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-xl font-bold">Coordinator dashboard</h1>
      <p className="mt-1 text-sm text-slate-600">
        Confirm a pledge only when the items or hours have actually arrived. Confirming moves the progress bar and
        gives the helper points.
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor="org" className="block text-xs font-medium text-slate-500">
            Acting for organisation
          </label>
          <select
            id="org"
            value={orgId}
            onChange={(e) => setOrgId(e.target.value)}
            className="mt-0.5 max-w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
          >
            <option value="all">All organisations (demo)</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
        {USING_SUPABASE ? (
          <DemoBadge>You only see pledges for organisations you coordinate (enforced by the database)</DemoBadge>
        ) : (
          <DemoBadge>Local demo: no login, any coordinator can act for any organisation</DemoBadge>
        )}
      </div>

      {message && (
        <p className="mt-3 rounded bg-green-50 p-2 text-sm text-green-800" role="status">
          {message}
        </p>
      )}

      <h2 className="mt-4 text-sm font-semibold text-slate-600">
        {pledges ? `${pledges.length} pledges waiting for confirmation` : 'Loading…'}
      </h2>
      {pledges && pledges.length === 0 && (
        <p className="mt-2 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
          Nothing to confirm right now.
        </p>
      )}
      <ul className="mt-2 space-y-2">
        {pledges?.map((p) => (
          <li key={p.id} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">
                  {p.qty} {p.item.unit} · {p.item.name}
                </p>
                <p className="text-sm text-slate-600">
                  For <Link to={`/needs/${p.need.id}`} className="text-teal-700 underline">{p.need.title}</Link> ·{' '}
                  {p.org.name}
                </p>
                <p className="text-xs text-slate-500">
                  From {p.helper?.name ?? p.helper_id} · pledged {new Date(p.created_at).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handle('confirm', p)}
                  className="inline-flex items-center gap-1 rounded-md bg-green-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-800"
                >
                  <Check size={16} /> Confirm received
                </button>
                <button
                  type="button"
                  onClick={() => handle('reject', p)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100"
                >
                  <X size={16} /> Reject
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
