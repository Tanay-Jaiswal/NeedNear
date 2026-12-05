import { Link } from 'react-router-dom';
import { MapPin, RotateCcw } from 'lucide-react';
import { ROLES, useRole } from '../lib/role.jsx';
import { resetDemoData } from '../lib/api.js';

export default function Navbar() {
  const { role, setRole } = useRole();

  async function handleReset() {
    await resetDemoData();
    window.location.reload();
  }

  return (
    <header className="bg-white border-b border-slate-200">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <Link to="/" className="flex items-center gap-1.5 text-lg font-bold text-teal-700">
          <MapPin size={20} aria-hidden="true" /> NeedNear
        </Link>
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="role" className="text-slate-500">
            Demo role
          </label>
          <select
            id="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1"
          >
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleReset}
            title="Reset demo data"
            aria-label="Reset demo data"
            className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
