// Demo role switcher state. There is no login in M1: the role is picked from a
// dropdown and remembered in localStorage. Real login (Supabase Auth) comes in M3.
import { createContext, useContext, useState } from 'react';

export const ROLES = [
  { id: 'helper', label: 'Helper' },
  { id: 'coordinator', label: 'Coordinator' },
  { id: 'moderator', label: 'Moderator' },
];

const RoleContext = createContext(null);
const KEY = 'neednear-demo-role';

export function RoleProvider({ children }) {
  const [role, setRoleState] = useState(() => localStorage.getItem(KEY) || 'helper');

  function setRole(next) {
    localStorage.setItem(KEY, next);
    setRoleState(next);
  }

  return <RoleContext.Provider value={{ role, setRole }}>{children}</RoleContext.Provider>;
}

export function useRole() {
  return useContext(RoleContext);
}
