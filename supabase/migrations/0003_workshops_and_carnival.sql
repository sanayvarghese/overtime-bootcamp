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
