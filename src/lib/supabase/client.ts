import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type ScenarioRow = {
  id: string;
  user_id: string;
  name: string;
  years: number;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}
