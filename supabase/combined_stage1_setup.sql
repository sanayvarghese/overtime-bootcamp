-- === 0001_extensions_and_enums.sql ===
-- 0001_extensions_and_enums.sql
-- Core extensions and domain enums for OVERTIME 2026

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $$ BEGIN
  CREATE TYPE app_role AS ENUM ('participant', 'volunteer', 'organiser', 'judge');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE volunteer_permission_type AS ENUM (
    'registration',
    'stall',
    'workshop',
    'corporate',
    'activity',
    'organising'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE passport_inventory_status AS ENUM ('available', 'assigned', 'replaced', 'revoked');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE passport_assignment_status AS ENUM ('active', 'replaced', 'revoked');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE stall_status AS ENUM ('open', 'in_session', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE exec_role AS ENUM ('CEO', 'CTO', 'COO', 'CPO', 'CFO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE score_status AS ENUM ('active', 'corrected', 'revoked');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE eval_status AS ENUM ('draft', 'submitted', 'reopened');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('verified', 'pending');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE side_quest_difficulty AS ENUM ('easy', 'medium', 'hard');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


-- === 0002_identity_and_passports.sql ===
-- 0002_identity_and_passports.sql
-- Identity anchor, staff roles, volunteer permissions, passport inventory & history

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  granted_by UUID REFERENCES auth.users(id),
  revoked_by UUID REFERENCES auth.users(id),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS volunteer_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  permission volunteer_permission_type NOT NULL,
  granted_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, permission)
);

CREATE TABLE IF NOT EXISTS volunteers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  assigned_station TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS judges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  organisation TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS registration_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  filename TEXT NOT NULL,
  total_rows INTEGER NOT NULL DEFAULT 0,
  imported_rows INTEGER NOT NULL DEFAULT 0,
  skipped_rows INTEGER NOT NULL DEFAULT 0,
  imported_by UUID REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  registration_id TEXT NOT NULL UNIQUE,
  booking_id TEXT UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT,
  email_lower TEXT GENERATED ALWAYS AS (LOWER(TRIM(email))) STORED,
  phone TEXT,
  phone_norm TEXT,
  college TEXT,
  current_passport TEXT,
  activated_at TIMESTAMPTZ,
  must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
  is_excluded BOOLEAN NOT NULL DEFAULT FALSE,
  import_id UUID REFERENCES registration_imports(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_participants_name_trgm ON participants USING GIN (full_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_participants_email_lower ON participants (email_lower);
CREATE INDEX IF NOT EXISTS idx_participants_phone_norm ON participants (phone_norm);
CREATE INDEX IF NOT EXISTS idx_participants_booking_id ON participants (LOWER(booking_id));
CREATE INDEX IF NOT EXISTS idx_participants_current_passport ON participants (current_passport);

CREATE TABLE IF NOT EXISTS passports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passport_number TEXT NOT NULL UNIQUE,
  status passport_inventory_status NOT NULL DEFAULT 'available',
  batch_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS passport_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
  passport_number TEXT NOT NULL UNIQUE REFERENCES passports(passport_number) ON DELETE RESTRICT,
  status passport_assignment_status NOT NULL DEFAULT 'active',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  assigned_by UUID REFERENCES auth.users(id),
  revoked_at TIMESTAMPTZ,
  revoked_by UUID REFERENCES auth.users(id),
  replacement_reason TEXT,
  previous_passport_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Critical invariant: only ONE active passport per participant at any time
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_passport_per_participant
  ON passport_assignments (participant_id)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS auth_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier TEXT NOT NULL,
  ip_address TEXT,
  attempt_type TEXT NOT NULL, -- 'login' | 'activate'
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_attempts_lookup
  ON auth_attempts (identifier, attempt_type, created_at DESC);


-- === 0003_workshops_and_carnival.sql ===
-- 0003_workshops_and_carnival.sql
-- Workshops, attendance, AI Career Carnival stalls, tiers & completions

CREATE TABLE IF NOT EXISTS workshops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  resource_person TEXT,
  venue TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  points INTEGER NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workshop_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id UUID NOT NULL REFERENCES workshops(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workshop_id, participant_id)
);

CREATE TABLE IF NOT EXISTS workshop_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id UUID NOT NULL REFERENCES workshops(id) ON DELETE RESTRICT,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
  verification verification_status NOT NULL DEFAULT 'verified',
  status score_status NOT NULL DEFAULT 'active',
  recorded_by UUID REFERENCES auth.users(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_workshop_attendance
  ON workshop_attendance (participant_id, workshop_id)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS performance_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE, -- 'participation' | 'second_place' | 'first_place'
  label TEXT NOT NULL,
  default_points INTEGER NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stalls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stall_number INTEGER NOT NULL UNIQUE,
  role_title TEXT NOT NULL,
  description TEXT,
  challenge_overview TEXT,
  prerequisites TEXT,
  required_equipment TEXT,
  session_timing TEXT,
  batch_duration_minutes INTEGER NOT NULL DEFAULT 25,
  sponsor_name TEXT,
  sponsor_logo_url TEXT,
  is_repeatable BOOLEAN NOT NULL DEFAULT FALSE,
  tier_points_override JSONB, -- optional {"participation": 10, "second_place": 20, "first_place": 30}
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stall_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stall_id UUID NOT NULL REFERENCES stalls(id) ON DELETE CASCADE,
  volunteer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stall_id, volunteer_user_id)
);

CREATE TABLE IF NOT EXISTS stall_live_status (
  stall_id UUID PRIMARY KEY REFERENCES stalls(id) ON DELETE CASCADE,
  status stall_status NOT NULL DEFAULT 'closed',
  next_batch_at TIMESTAMPTZ,
  countdown_minutes INTEGER,
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stall_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stall_id UUID NOT NULL REFERENCES stalls(id) ON DELETE CASCADE,
  status stall_status NOT NULL,
  next_batch_at TIMESTAMPTZ,
  changed_by UUID REFERENCES auth.users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS carnival_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stall_id UUID NOT NULL REFERENCES stalls(id) ON DELETE RESTRICT,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
  tier_id UUID NOT NULL REFERENCES performance_tiers(id) ON DELETE RESTRICT,
  points_awarded INTEGER NOT NULL,
  status score_status NOT NULL DEFAULT 'active',
  recorded_by UUID REFERENCES auth.users(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_carnival_completions_participant
  ON carnival_completions (participant_id, stall_id);


-- === 0004_corporate_sim_and_judging.sql ===
-- 0004_corporate_sim_and_judging.sql
-- Corporate Simulation (5 companies = houses, 6 departments, executives), side quests & judging

CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  workspace_url TEXT, -- Shared Google Drive link assigned by organiser
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  completed_by_participant_id UUID REFERENCES participants(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  deliverables_summary TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS company_departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  UNIQUE (company_id, department_id)
);

CREATE TABLE IF NOT EXISTS team_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seed TEXT NOT NULL,
  proposal_data JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- 'draft' | 'confirmed' | 'discarded'
  created_by UUID REFERENCES auth.users(id),
  confirmed_by UUID REFERENCES auth.users(id),
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS company_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by UUID REFERENCES auth.users(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (company_id, department_id) REFERENCES company_departments(company_id, department_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_company_membership
  ON company_memberships (participant_id)
  WHERE is_active = TRUE;

-- Composite unique constraint to enforce executives belong to their assigned company
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_membership_participant_company
  ON company_memberships (participant_id, company_id)
  WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS executive_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  role exec_role NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by UUID REFERENCES auth.users(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, role)
);

CREATE TABLE IF NOT EXISTS departmental_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  points INTEGER NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES departmental_tasks(id) ON DELETE RESTRICT,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  status score_status NOT NULL DEFAULT 'active',
  recorded_by UUID REFERENCES auth.users(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS side_quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  difficulty side_quest_difficulty NOT NULL DEFAULT 'easy',
  company_points INTEGER NOT NULL DEFAULT 5,
  individual_points INTEGER NOT NULL DEFAULT 5,
  eligible_company_ids UUID[], -- NULL means all companies eligible
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS side_quest_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  side_quest_id UUID NOT NULL REFERENCES side_quests(id) ON DELETE RESTRICT,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  company_points_awarded INTEGER NOT NULL,
  status score_status NOT NULL DEFAULT 'active',
  recorded_by UUID REFERENCES auth.users(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_side_quest_per_company
  ON side_quest_completions (side_quest_id, company_id)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS side_quest_contributors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  completion_id UUID NOT NULL REFERENCES side_quest_completions(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
  individual_points_awarded INTEGER NOT NULL DEFAULT 0,
  UNIQUE (completion_id, participant_id)
);

CREATE TABLE IF NOT EXISTS judge_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  judge_id UUID NOT NULL REFERENCES judges(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  is_public_stage BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (judge_id, company_id)
);

CREATE TABLE IF NOT EXISTS company_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  judge_id UUID NOT NULL REFERENCES judges(id) ON DELETE CASCADE,
  departmental_challenges_score NUMERIC(5,2) CHECK (departmental_challenges_score BETWEEN 0 AND 100),
  collaboration_score NUMERIC(5,2) CHECK (collaboration_score BETWEEN 0 AND 100),
  integrated_solution_score NUMERIC(5,2) CHECK (integrated_solution_score BETWEEN 0 AND 100),
  presentation_score NUMERIC(5,2) CHECK (presentation_score BETWEEN 0 AND 100),
  weighted_base_score NUMERIC(5,2) GENERATED ALWAYS AS (
    ROUND(
      COALESCE(departmental_challenges_score, 0) * 0.35 +
      COALESCE(collaboration_score, 0) * 0.20 +
      COALESCE(integrated_solution_score, 0) * 0.25 +
      COALESCE(presentation_score, 0) * 0.10,
      2
    )
  ) STORED,
  remarks TEXT,
  status eval_status NOT NULL DEFAULT 'draft',
  submitted_at TIMESTAMPTZ,
  reopened_by UUID REFERENCES auth.users(id),
  reopened_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, judge_id)
);

CREATE TABLE IF NOT EXISTS presentations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
  is_public_stage BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_judge_id UUID REFERENCES judges(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER,
  overrun_seconds INTEGER DEFAULT 0,
  penalty_points NUMERIC(5,2) NOT NULL DEFAULT 0,
  recorded_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- === 0005_scoring_activities_and_admin.sql ===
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


-- === 0006_rls_and_helpers.sql ===
-- 0006_rls_and_helpers.sql
-- Role helper functions, updated_at trigger, and Row Level Security policies

-- Generic updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Role & permission helpers (SECURITY DEFINER, fixed search_path)
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM user_roles
  WHERE user_id = auth.uid()
    AND is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION is_organiser()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(get_my_role() = 'organiser', FALSE);
$$;

CREATE OR REPLACE FUNCTION is_volunteer()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(get_my_role() = 'volunteer', FALSE);
$$;

CREATE OR REPLACE FUNCTION is_judge()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(get_my_role() = 'judge', FALSE);
$$;

CREATE OR REPLACE FUNCTION has_volunteer_permission(perm volunteer_permission_type)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT is_organiser() OR (
    is_volunteer() AND EXISTS (
      SELECT 1
      FROM volunteer_permissions
      WHERE user_id = auth.uid()
        AND permission = perm
    )
  );
$$;

CREATE OR REPLACE FUNCTION get_my_participant_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM participants
  WHERE auth_user_id = auth.uid()
  LIMIT 1;
$$;

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE judges ENABLE ROW LEVEL SECURITY;
ALTER TABLE registration_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE passports ENABLE ROW LEVEL SECURITY;
ALTER TABLE passport_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshops ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshop_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE workshop_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE performance_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE stalls ENABLE ROW LEVEL SECURITY;
ALTER TABLE stall_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE stall_live_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE stall_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE carnival_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE executive_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE departmental_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE side_quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE side_quest_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE side_quest_contributors ENABLE ROW LEVEL SECURITY;
ALTER TABLE judge_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE presentations ENABLE ROW LEVEL SECURITY;
ALTER TABLE score_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_score_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sponsor_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE map_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_snapshots ENABLE ROW LEVEL SECURITY;

-- Profiles & Roles
CREATE POLICY "profiles_select_self_or_organiser" ON profiles
  FOR SELECT USING (id = auth.uid() OR is_organiser());
CREATE POLICY "profiles_update_self" ON profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "user_roles_select_self_or_organiser" ON user_roles
  FOR SELECT USING (user_id = auth.uid() OR is_organiser());
CREATE POLICY "user_roles_admin_all" ON user_roles
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "volunteer_perms_select_self_or_organiser" ON volunteer_permissions
  FOR SELECT USING (user_id = auth.uid() OR is_organiser());
CREATE POLICY "volunteer_perms_admin_all" ON volunteer_permissions
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "volunteers_select_staff" ON volunteers
  FOR SELECT USING (user_id = auth.uid() OR is_organiser());
CREATE POLICY "volunteers_admin_all" ON volunteers
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "judges_select_self_or_organiser" ON judges
  FOR SELECT USING (user_id = auth.uid() OR is_organiser());
CREATE POLICY "judges_admin_all" ON judges
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

-- Participants & Passports
CREATE POLICY "participants_select_self_or_organiser" ON participants
  FOR SELECT USING (auth_user_id = auth.uid() OR is_organiser());
CREATE POLICY "participants_admin_all" ON participants
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "passports_select_staff" ON passports
  FOR SELECT USING (is_organiser() OR is_volunteer());
CREATE POLICY "passports_admin_all" ON passports
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "passport_assignments_select_self_or_staff" ON passport_assignments
  FOR SELECT USING (
    participant_id = get_my_participant_id() OR is_organiser() OR has_volunteer_permission('registration')
  );

CREATE POLICY "registration_imports_admin" ON registration_imports
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

-- Public/Authenticated Read Config Tables
CREATE POLICY "workshops_read_auth" ON workshops FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "workshops_admin_write" ON workshops FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "performance_tiers_read_auth" ON performance_tiers FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "performance_tiers_admin_write" ON performance_tiers FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "stalls_read_auth" ON stalls FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "stalls_admin_write" ON stalls FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "stall_live_status_read_auth" ON stall_live_status FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "stall_assignments_read_staff" ON stall_assignments
  FOR SELECT USING (volunteer_user_id = auth.uid() OR is_organiser());
CREATE POLICY "stall_assignments_admin_write" ON stall_assignments
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "companies_read_auth" ON companies FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "companies_admin_write" ON companies FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "departments_read_auth" ON departments FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "departments_admin_write" ON departments FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "company_departments_read_auth" ON company_departments FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "company_departments_admin_write" ON company_departments FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "side_quests_read_auth" ON side_quests FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "side_quests_admin_write" ON side_quests FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "event_activities_read_auth" ON event_activities FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "event_activities_admin_write" ON event_activities FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "schedule_items_read_auth" ON schedule_items FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "schedule_items_admin_write" ON schedule_items FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "sponsor_assets_read_auth" ON sponsor_assets FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "sponsor_assets_admin_write" ON sponsor_assets FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "event_settings_read_auth" ON event_settings FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "event_settings_admin_write" ON event_settings FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "map_locations_read_auth" ON map_locations FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "map_locations_admin_write" ON map_locations FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

-- Participant-Scoped Event Records (Never expose other participants' scores)
CREATE POLICY "workshop_enrollments_self_or_staff" ON workshop_enrollments
  FOR SELECT USING (participant_id = get_my_participant_id() OR is_organiser() OR is_volunteer());
CREATE POLICY "workshop_enrollments_self_insert" ON workshop_enrollments
  FOR INSERT WITH CHECK (participant_id = get_my_participant_id());

CREATE POLICY "workshop_attendance_self_or_staff" ON workshop_attendance
  FOR SELECT USING (participant_id = get_my_participant_id() OR is_organiser() OR is_volunteer());

CREATE POLICY "carnival_completions_self_or_staff" ON carnival_completions
  FOR SELECT USING (participant_id = get_my_participant_id() OR is_organiser() OR is_volunteer());

CREATE POLICY "score_transactions_self_or_staff" ON score_transactions
  FOR SELECT USING (participant_id = get_my_participant_id() OR is_organiser() OR is_volunteer());

-- Corporate Simulation Memberships (Participants can see their own company roster)
CREATE POLICY "company_memberships_read" ON company_memberships
  FOR SELECT USING (
    is_organiser() OR is_volunteer() OR company_id IN (
      SELECT cm.company_id FROM company_memberships cm
      WHERE cm.participant_id = get_my_participant_id() AND cm.is_active = TRUE
    )
  );

CREATE POLICY "executive_assignments_read" ON executive_assignments
  FOR SELECT USING (
    is_organiser() OR is_volunteer() OR company_id IN (
      SELECT cm.company_id FROM company_memberships cm
      WHERE cm.participant_id = get_my_participant_id() AND cm.is_active = TRUE
    )
  );

-- Judging (Judges see only assigned companies and their own evaluations)
CREATE POLICY "judge_assignments_read" ON judge_assignments
  FOR SELECT USING (
    is_organiser() OR judge_id IN (SELECT id FROM judges WHERE user_id = auth.uid())
  );
CREATE POLICY "judge_assignments_admin" ON judge_assignments
  FOR ALL USING (is_organiser()) WITH CHECK (is_organiser());

CREATE POLICY "company_evaluations_read" ON company_evaluations
  FOR SELECT USING (
    is_organiser() OR judge_id IN (SELECT id FROM judges WHERE user_id = auth.uid())
  );

-- Audit Logs (Organiser read only; writes via service-role or SECURITY DEFINER RPCs)
CREATE POLICY "audit_logs_organiser_read" ON audit_logs
  FOR SELECT USING (is_organiser());

-- Company results & leaderboards (Organisers and Volunteers only; participants see finalised or own company via RPC)
CREATE POLICY "company_results_staff_read" ON company_results
  FOR SELECT USING (is_organiser() OR is_volunteer());


-- === seed.sql ===
-- supabase/seed.sql
-- Minimal baseline configuration for OVERTIME 2026

INSERT INTO event_settings (key, value) VALUES
  ('cert_required_workshops', '2'::jsonb),
  ('side_quest_points', '{"easy": 5, "medium": 10, "hard": 20}'::jsonb),
  ('side_quest_company_cap', '10'::jsonb),
  ('criteria_weights', '{"departmental": 35, "collaboration": 20, "integrated": 25, "presentation": 10}'::jsonb),
  ('judge_aggregation', '"mean"'::jsonb),
  ('sim_current_phase', '"Company Formation & Executive Selection"'::jsonb),
  ('problem_statement_url', '""'::jsonb),
  ('results_finalised', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO performance_tiers (code, label, default_points, sort_order) VALUES
  ('participation', 'Participation', 10, 1),
  ('second_place', '2nd Place', 20, 2),
  ('first_place', '1st Place', 30, 3)
ON CONFLICT (code) DO NOTHING;

INSERT INTO departments (code, name, description, deliverables_summary, sort_order) VALUES
  ('CIR', 'Client Intelligence & Research', 'Understand the problem, identify target users, collect requirements, and identify constraints.', 'Target-user profile, problem analysis, user requirements, constraints.', 1),
  ('PED', 'Product & Experience Design', 'Develop the product concept, user journey, features, and interface design.', 'Feature list, user journey, wireframe, product priorities.', 2),
  ('AED', 'AI Engineering & Development', 'Decide the AI approach, design the system architecture, and develop the proposed solution or prototype.', 'AI approach, model selection, system workflow, prototype.', 3),
  ('AES', 'AI Evaluation & Safety', 'Test the proposed solution, identify errors, assess risks, and recommend improvements.', 'Test cases, error identification, risk assessment, recommendations.', 4),
  ('DI', 'Deployment & Infrastructure', 'Plan the technical deployment, infrastructure, scalability, security, and maintenance.', 'Deployment architecture, infrastructure, scalability, security.', 5),
  ('BSF', 'Business Strategy & Finance', 'Develop the business model, estimate costs, assess financial feasibility, and plan sustainability.', 'Cost estimation, budget allocation, revenue/sustainability model.', 6)
ON CONFLICT (code) DO NOTHING;

INSERT INTO workshops (code, title, description, resource_person, venue, points) VALUES
  ('WS1', 'Introductory AI Workshop 1', 'Foundational hands-on AI session.', 'TBD', 'Main Auditorium', 15),
  ('WS2', 'Introductory AI Workshop 2', 'Applied AI tools & workflows session.', 'TBD', 'Seminar Hall A', 15)
ON CONFLICT (code) DO NOTHING;

INSERT INTO companies (code, name, description) VALUES
  ('COMP-1', 'Apex AI Labs', 'Simulated AI Company 1 (House 1)'),
  ('COMP-2', 'NovaMind Systems', 'Simulated AI Company 2 (House 2)'),
  ('COMP-3', 'Vanguard Neural', 'Simulated AI Company 3 (House 3)'),
  ('COMP-4', 'Kinetix Intelligence', 'Simulated AI Company 4 (House 4)'),
  ('COMP-5', 'Synthetix Core', 'Simulated AI Company 5 (House 5)')
ON CONFLICT (code) DO NOTHING;

-- Link all 6 departments to all 5 companies
INSERT INTO company_departments (company_id, department_id)
SELECT c.id, d.id FROM companies c CROSS JOIN departments d
ON CONFLICT (company_id, department_id) DO NOTHING;
