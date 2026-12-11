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
