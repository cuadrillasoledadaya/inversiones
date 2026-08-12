-- Migration 0001: Cloud sync schema for calculadora-inversion-pwa
-- Creates the scenarios table for Supabase cloud sync with LWW resolution.

CREATE TABLE IF NOT EXISTS scenarios (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL,
  name       TEXT NOT NULL,
  years      INTEGER NOT NULL DEFAULT 20,
  data       JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for efficient user-scenario lookups
CREATE INDEX IF NOT EXISTS idx_scenarios_user_id ON scenarios (user_id);

-- Index for LWW ordering
CREATE INDEX IF NOT EXISTS idx_scenarios_updated_at ON scenarios (updated_at DESC);

-- Server trigger: always set updated_at = now() on insert or update
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at
  BEFORE INSERT OR UPDATE ON scenarios
  FOR EACH ROW
  EXECUTE FUNCTION trigger_set_updated_at();

-- Row-Level Security policies
ALTER TABLE scenarios ENABLE ROW LEVEL SECURITY;

-- Policy: users can only see/modify their own scenarios
-- For authenticated users: auth.uid()
-- For anonymous users: current_setting('app.user_id')::uuid
CREATE POLICY scenarios_user_isolation ON scenarios
  FOR ALL
  USING (
    user_id = auth.uid()
    OR user_id = current_setting('app.user_id', true)::uuid
  )
  WITH CHECK (
    user_id = auth.uid()
    OR user_id = current_setting('app.user_id', true)::uuid
  );
