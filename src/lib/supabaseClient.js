// Creates the Supabase client from environment variables (see .env.example).
// The anon key is meant to be public: security comes from the database's
// Row Level Security rules, not from hiding this key.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null;
