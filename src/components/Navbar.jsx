import { Link, NavLink, useNavigate } from 'react-router-dom';
import { MapPin, RotateCcw } from 'lucide-react';
import { ROLES, useRole } from '../lib/role.jsx';
import { USING_SUPABASE, resetDemoData, signOut } from '../lib/api.js';

export default function Navbar() {
  const { role, setRole, profile } = useRole();
  const navigate = useNavigate();

  // Links shown depend on the role.
  const links = [{ to: '/', label: 'Map' }];
  if (role === 'helper') links.push({ to: '/profile', label: 'My profile' });
  if (role === 'coordinator') {
    links.push({ to: '/coordinator', label: 'Dashboard' });
    links.push({ to: '/coordinator/new', label: 'Post need' });
  }
  if (role === 'moderator') links.push({ to: '/moderator', label: 'Review' });

  function handleRoleChange(next) {
    setRole(next);
    navigate('/');
  }

  async function handleReset() {
    await resetDemoData();
    window.location.reload();
  }

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  return (
    <header className="bg-white border-b border-slate-200">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <Link to="/" className="flex items-center gap-1.5 text-lg font-bold text-teal-700">
          <MapPin size={20} aria-hidden="true" /> NeedNear
        </Link>
        <nav className="flex gap-1 text-sm" aria-label="Main">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end
              className={({ isActive }) =>
                `rounded-md px-2 py-1 ${isActive ? 'bg-teal-50 font-semibold text-teal-800' : 'text-slate-600 hover:bg-slate-100'}`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        {USING_SUPABASE ? (
          <div className="flex items-center gap-2 text-sm">
            {profile ? (
              <>
                <span className="text-slate-600">
                  {profile.name} <span className="text-slate-400">({profile.role})</span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-md border border-slate-300 px-2 py-1 hover:bg-slate-100"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link to="/login" className="rounded-md bg-teal-700 px-3 py-1 font-semibold text-white hover:bg-teal-800">
                Sign in
              </Link>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm">
            <label htmlFor="role" className="text-slate-500">
              Demo role
            </label>
            <select
              id="role"
              value={role}
              onChange={(e) => handleRoleChange(e.target.value)}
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
        )}
      </div>
    </header>
  );
}
