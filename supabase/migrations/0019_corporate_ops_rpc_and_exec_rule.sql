-- 0019_corporate_ops_rpc_and_exec_rule.sql
-- 1. RPC get_corporate_rosters() so corporate volunteers can read member names without direct participants RLS access
-- 2. Prevent a participant from holding multiple Chief/Executive roles simultaneously (while keeping their department)

CREATE UNIQUE INDEX IF NOT EXISTS uq_one_exec_role_per_participant
  ON executive_assignments (participant_id)
  WHERE is_active = TRUE;

CREATE OR REPLACE FUNCTION get_corporate_rosters()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_companies JSONB;
  v_departments JSONB;
  v_members JSONB;
  v_execs JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('corporate')) THEN
    RAISE EXCEPTION 'Unauthorised: corporate permission required';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'code', c.code,
      'name', c.name,
      'workspace_url', c.workspace_url,
      'is_completed', c.is_completed
    ) ORDER BY c.code
  ), '[]'::jsonb)
  INTO v_companies
  FROM companies c
  WHERE c.is_active = TRUE;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object('id', d.id, 'name', d.name) ORDER BY d.sort_order
  ), '[]'::jsonb)
  INTO v_departments
  FROM departments d;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'participant_id', cm.participant_id,
      'company_id', cm.company_id,
      'department_id', cm.department_id,
      'full_name', p.full_name,
      'registration_id', p.registration_id
    ) ORDER BY p.full_name
  ), '[]'::jsonb)
  INTO v_members
  FROM company_memberships cm
  JOIN participants p ON p.id = cm.participant_id
  WHERE cm.is_active = TRUE;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'company_id', ea.company_id,
      'participant_id', ea.participant_id,
      'role', ea.role::text
    )
  ), '[]'::jsonb)
  INTO v_execs
  FROM executive_assignments ea
  WHERE ea.is_active = TRUE;

  RETURN jsonb_build_object(
    'companies', v_companies,
    'departments', v_departments,
    'members', v_members,
    'executives', v_execs
  );
END;
$$;

CREATE OR REPLACE FUNCTION set_executive(
  p_company_id UUID,
  p_role exec_role,
  p_participant_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_member BOOLEAN;
  v_existing_role exec_role;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('corporate')) THEN
    RAISE EXCEPTION 'Unauthorised: corporate permission required';
  END IF;

  IF p_participant_id IS NULL THEN
    DELETE FROM executive_assignments
    WHERE company_id = p_company_id AND role = p_role;

    INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
    VALUES (
      auth.uid(), get_my_role()::text, 'executive_cleared', 'company', p_company_id::text,
      jsonb_build_object('role', p_role::text)
    );
    RETURN jsonb_build_object('ok', TRUE);
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM company_memberships
    WHERE participant_id = p_participant_id
      AND company_id = p_company_id
      AND is_active = TRUE
  ) INTO v_is_member;

  IF NOT v_is_member THEN
    RAISE EXCEPTION 'Participant must be an active member of this company';
  END IF;

  SELECT role INTO v_existing_role
  FROM executive_assignments
  WHERE participant_id = p_participant_id
    AND is_active = TRUE
    AND role <> p_role
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'This member already holds the % role. Unassign them from % first.', v_existing_role, v_existing_role;
  END IF;

  INSERT INTO executive_assignments (company_id, participant_id, role, is_active, assigned_by)
  VALUES (p_company_id, p_participant_id, p_role, TRUE, auth.uid())
  ON CONFLICT (company_id, role) DO UPDATE
  SET participant_id = EXCLUDED.participant_id,
      is_active = TRUE,
      assigned_by = auth.uid(),
      assigned_at = NOW();

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(), get_my_role()::text, 'executive_assigned', 'company', p_company_id::text,
    jsonb_build_object('role', p_role::text, 'participant_id', p_participant_id)
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;
