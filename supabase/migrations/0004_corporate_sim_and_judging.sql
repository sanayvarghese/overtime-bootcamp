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
