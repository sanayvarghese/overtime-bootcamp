-- 0005_scoring_activities_and_admin.sql
-- Append-only score ledger, company results, event activities, audit logs & settings

CREATE TABLE IF NOT EXISTS score_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
  category TEXT NOT NULL, -- 'workshop' | 'carnival' | 'departmental' | 'side_quest' | 'talent_show' | 'campfire' | 'treasure_hunt' | 'other'
  source_type TEXT NOT NULL,
  source_id UUID,
  points INTEGER NOT NULL,
  performance_tier TEXT,
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  status score_status NOT NULL DEFAULT 'active',
  supersedes_id UUID REFERENCES score_transactions(id),
  reason TEXT,
  awarded_by UUID REFERENCES auth.users(id),
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_score_tx_participant_active
  ON score_transactions (participant_id)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS company_score_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  component TEXT NOT NULL,
  points NUMERIC(6,2) NOT NULL,
  source_id UUID,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS company_results (
  company_id UUID PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
  base_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  side_quest_bonus NUMERIC(5,2) NOT NULL DEFAULT 0,
  penalty_points NUMERIC(5,2) NOT NULL DEFAULT 0,
  final_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  final_rank INTEGER,
  is_finalised BOOLEAN NOT NULL DEFAULT FALSE,
  finalised_by UUID REFERENCES auth.users(id),
  finalised_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL, -- 'treasure_hunt' | 'talent_show' | 'campfire' | 'other'
  scope TEXT NOT NULL DEFAULT 'individual', -- 'individual' | 'team'
  default_points INTEGER NOT NULL DEFAULT 10,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES event_activities(id) ON DELETE RESTRICT,
  participant_id UUID REFERENCES participants(id) ON DELETE RESTRICT,
  company_id UUID REFERENCES companies(id) ON DELETE RESTRICT,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  status score_status NOT NULL DEFAULT 'active',
  recorded_by UUID REFERENCES auth.users(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  CHECK (participant_id IS NOT NULL OR company_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS schedule_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_label TEXT NOT NULL, -- 'Friday' | 'Saturday' | 'Sunday'
  time_range TEXT NOT NULL,
  title TEXT NOT NULL,
  details TEXT,
  venue TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id),
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  before_state JSONB,
  after_state JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce append-only audit_logs
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and cannot be modified or deleted';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TABLE IF NOT EXISTS sponsor_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tier_label TEXT, -- 'Title' | 'Co-Presenting' | 'Venue' | 'Stall Partner'
  logo_url TEXT,
  target_url TEXT,
  display_priority INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS map_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  location_type TEXT NOT NULL, -- 'stall' | 'workshop' | 'help_desk' | 'other'
  stall_id UUID REFERENCES stalls(id) ON DELETE CASCADE,
  workshop_id UUID REFERENCES workshops(id) ON DELETE CASCADE,
  x_percent NUMERIC(5,2) NOT NULL DEFAULT 50,
  y_percent NUMERIC(5,2) NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY,
  actor_user_id UUID REFERENCES auth.users(id),
  action_type TEXT NOT NULL,
  response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leaderboard_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_type TEXT NOT NULL, -- 'individual' | 'company'
  payload JSONB NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
