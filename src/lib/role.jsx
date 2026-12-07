// Who is using the app and in which role.
// - Local mode: no login. The role is picked from a demo dropdown (saved in localStorage).
// - Supabase mode: the role comes from the signed-in user's profile row in the database.
//   A visitor who is not signed in has the role 'visitor'.
import { createContext, useContext, useEffect, useState } from 'react';
import { USING_SUPABASE, getCurrentProfile, onAuthChange } from './api.js';

export const ROLES = [
  { id: 'helper', label: 'Helper' },
  { id: 'coordinator', label: 'Coordinator' },
  { id: 'moderator', label: 'Moderator' },
];

const RoleContext = createContext(null);
const KEY = 'neednear-demo-role';

export function RoleProvider({ children }) {
  const [demoRole, setDemoRole] = useState(() => localStorage.getItem(KEY) || 'helper');
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    if (!USING_SUPABASE) return undefined;
    const refresh = () => getCurrentProfile().then(setProfile).catch(() => setProfile(null));
    refresh();
    return onAuthChange(refresh);
  }, []);

  function setRole(next) {
    localStorage.setItem(KEY, next);
    setDemoRole(next);
  }

  const role = USING_SUPABASE ? (profile?.role ?? 'visitor') : demoRole;

  return <RoleContext.Provider value={{ role, setRole, profile }}>{children}</RoleContext.Provider>;
}

export function useRole() {
  return useContext(RoleContext);
}
