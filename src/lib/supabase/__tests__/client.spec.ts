import { describe, it, expect } from 'vitest';
import { getSupabaseClient } from '../client';

describe('Supabase client', () => {
  it('returns null when env vars are missing', () => {
    const prev = { ...process.env };
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(getSupabaseClient()).toBeNull();
    process.env = prev;
  });

  it('returns a client when env vars are present', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    const c = getSupabaseClient();
    expect(c).not.toBeNull();
  });
});
