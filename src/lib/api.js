// ALL data access goes through this file. Pages and components import from here only.
//
// Two backends with the SAME function names:
//   - api-supabase.js: the real database (used when VITE_SUPABASE_URL and
//     VITE_SUPABASE_ANON_KEY are set in .env)
//   - api-local.js:    fictional data in the browser's localStorage (no setup needed)

import * as local from './api-local.js';
import * as remote from './api-supabase.js';
import { isSupabaseConfigured } from './supabaseClient.js';

export const USING_SUPABASE = isSupabaseConfigured;
const impl = USING_SUPABASE ? remote : local;

// Static info (same in both modes)
export const getDemoLocation = local.getDemoLocation;
export const getCategories = local.getCategories;

// Data
export const listNeeds = (...args) => impl.listNeeds(...args);
export const getNeed = (...args) => impl.getNeed(...args);
export const listOrganizations = (...args) => impl.listOrganizations(...args);
export const setOrganizationVerification = (...args) => impl.setOrganizationVerification(...args);
export const createNeed = (...args) => impl.createNeed(...args);
export const parseNeedText = (...args) => impl.parseNeedText(...args);
export const listFlaggedNeeds = (...args) => impl.listFlaggedNeeds(...args);
export const resolveFlaggedNeed = (...args) => impl.resolveFlaggedNeed(...args);
export const createPledge = (...args) => impl.createPledge(...args);
export const listPendingPledges = (...args) => impl.listPendingPledges(...args);
export const confirmPledge = (...args) => impl.confirmPledge(...args);
export const rejectPledge = (...args) => impl.rejectPledge(...args);
export const getProfile = (...args) => impl.getProfile(...args);
export const subscribeToChanges = (...args) => impl.subscribeToChanges(...args);
export const resetDemoData = (...args) => local.resetDemoData(...args);

// Login (Supabase mode only; local mode uses the demo role dropdown)
export const getCurrentProfile = (...args) => impl.getCurrentProfile(...args);
export const onAuthChange = (...args) => impl.onAuthChange(...args);
export const signIn = (...args) => remote.signIn(...args);
export const signUp = (...args) => remote.signUp(...args);
export const signOut = (...args) => remote.signOut(...args);
