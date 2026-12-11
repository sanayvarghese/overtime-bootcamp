-- 0011_corporate_sim_rpcs.sql
-- Corporate Simulation RPCs: team randomizer, manual moves, executives, CEO completion, Drive/problem links & side quests

CREATE OR REPLACE FUNCTION generate_team_proposal(p_seed TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_seed TEXT := COALESCE(NULLIF(TRIM(p_seed), ''), gen_random_uuid()::text);
  v_company_ids UUID[];
  v_dept_ids UUID[];
  v_c_count INTEGER;
  v_d_count INTEGER;
  v_assignments JSONB := '[]'::jsonb;
  v_proposal_id UUID;
  v_idx INTEGER := 0;
  v_rec RECORD;
  v_cid UUID;
  v_did UUID;
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  SELECT ARRAY_AGG(id ORDER BY code) INTO v_company_ids FROM companies WHERE is_active = TRUE;
  SELECT ARRAY_AGG(id ORDER BY sort_order) INTO v_dept_ids FROM departments;

  v_c_count := COALESCE(array_length(v_company_ids, 1), 0);
  v_d_count := COALESCE(array_length(v_dept_ids, 1), 0);

  IF v_c_count = 0 OR v_d_count = 0 THEN
    RAISE EXCEPTION 'Companies and departments must be configured first';
  END IF;

  FOR v_rec IN (
    SELECT id, full_name, college, registration_id
    FROM participants
    WHERE is_excluded = FALSE
    ORDER BY md5(id::text || v_seed)
  ) LOOP
    v_cid := v_company_ids[(v_idx % v_c_count) + 1];
    v_did := v_dept_ids[((v_idx / v_c_count) % v_d_count) + 1];

    v_assignments := v_assignments || jsonb_build_object(
      'participant_id', v_rec.id,
      'full_name', v_rec.full_name,
      'college', v_rec.college,
      'registration_id', v_rec.registration_id,
      'company_id', v_cid,
      'department_id', v_did
    );
    v_idx := v_idx + 1;
  END LOOP;

  INSERT INTO team_proposals (seed, proposal_data, status, created_by)
  VALUES (v_seed, v_assignments, 'draft', auth.uid())
  RETURNING id INTO v_proposal_id;

  RETURN jsonb_build_object(
    'proposal_id', v_proposal_id,
    'seed', v_seed,
    'total_participants', v_idx,
    'assignments', v_assignments
  );
END;
$$;

CREATE OR REPLACE FUNCTION confirm_team_proposal(p_proposal_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prop team_proposals%ROWTYPE;
  v_item JSONB;
  v_count INTEGER := 0;
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  SELECT * INTO v_prop FROM team_proposals WHERE id = p_proposal_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Proposal not found';
  END IF;
  IF v_prop.status <> 'draft' THEN
    RAISE EXCEPTION 'Proposal is already %', v_prop.status;
  END IF;

  UPDATE company_memberships SET is_active = FALSE WHERE is_active = TRUE;
  UPDATE executive_assignments SET is_active = FALSE WHERE is_active = TRUE;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_prop.proposal_data) LOOP
    INSERT INTO company_memberships (participant_id, company_id, department_id, is_active, assigned_by)
    VALUES (
      (v_item->>'participant_id')::UUID,
      (v_item->>'company_id')::UUID,
      (v_item->>'department_id')::UUID,
      TRUE,
      auth.uid()
    );
    v_count := v_count + 1;
  END LOOP;

  UPDATE team_proposals
  SET status = 'confirmed', confirmed_by = auth.uid(), confirmed_at = NOW()
  WHERE id = p_proposal_id;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(), 'organiser', 'team_proposal_confirmed', 'team_proposal', p_proposal_id::text,
    jsonb_build_object('members_assigned', v_count)
  );

  RETURN jsonb_build_object('ok', TRUE, 'members_assigned', v_count);
END;
$$;

CREATE OR REPLACE FUNCTION move_member(
  p_participant_id UUID,
  p_company_id UUID,
  p_department_id UUID,
  p_reason TEXT DEFAULT 'Manual assignment update'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old company_memberships%ROWTYPE;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('corporate')) THEN
    RAISE EXCEPTION 'Unauthorised: corporate permission required';
  END IF;

  SELECT * INTO v_old
  FROM company_memberships
  WHERE participant_id = p_participant_id AND is_active = TRUE
  FOR UPDATE;

  IF FOUND THEN
    UPDATE company_memberships SET is_active = FALSE WHERE id = v_old.id;
    IF v_old.company_id <> p_company_id THEN
      DELETE FROM executive_assignments
      WHERE participant_id = p_participant_id AND company_id = v_old.company_id;
    END IF;
  END IF;

  INSERT INTO company_memberships (participant_id, company_id, department_id, is_active, assigned_by)
  VALUES (p_participant_id, p_company_id, p_department_id, TRUE, auth.uid());

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, before_state, after_state, reason)
  VALUES (
    auth.uid(), get_my_role()::text, 'member_moved', 'participant', p_participant_id::text,
    CASE WHEN v_old.id IS NOT NULL THEN jsonb_build_object('company_id', v_old.company_id, 'department_id', v_old.department_id) ELSE NULL END,
    jsonb_build_object('company_id', p_company_id, 'department_id', p_department_id),
    p_reason
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION set_executive(
  p_company_id UUID,
  p_role exec_role,
  p_participant_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_member BOOLEAN;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('corporate')) THEN
    RAISE EXCEPTION 'Unauthorised: corporate permission required';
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

CREATE OR REPLACE FUNCTION mark_company_complete(p_company_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pid UUID := get_my_participant_id();
  v_is_ceo BOOLEAN := FALSE;
BEGIN
  IF NOT is_organiser() THEN
    IF v_pid IS NULL THEN
      RAISE EXCEPTION 'Unauthorised';
    END IF;
    SELECT EXISTS(
      SELECT 1 FROM executive_assignments
      WHERE company_id = p_company_id
        AND participant_id = v_pid
        AND role = 'CEO'
        AND is_active = TRUE
    ) INTO v_is_ceo;
    IF NOT v_is_ceo THEN
      RAISE EXCEPTION 'Only the company CEO or an organiser can mark work complete';
    END IF;
  END IF;

  UPDATE companies
  SET is_completed = TRUE,
      completed_at = NOW(),
      completed_by_participant_id = v_pid,
      updated_at = NOW()
  WHERE id = p_company_id;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(), COALESCE(get_my_role()::text, 'participant'), 'company_marked_complete', 'company', p_company_id::text,
    jsonb_build_object('completed_by_participant_id', v_pid)
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION complete_side_quest(
  p_side_quest_id UUID,
  p_participant_id UUID,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sq side_quests%ROWTYPE;
  v_part participants%ROWTYPE;
  v_mem company_memberships%ROWTYPE;
  v_comp companies%ROWTYPE;
  v_existing UUID;
  v_completion_id UUID;
  v_cached JSONB;
  v_result JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('corporate')) THEN
    RAISE EXCEPTION 'Unauthorised: corporate permission required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT response INTO v_cached FROM idempotency_keys WHERE key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_cached;
    END IF;
  END IF;

  SELECT * INTO v_sq FROM side_quests WHERE id = p_side_quest_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Side quest not found or inactive';
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = p_participant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  SELECT * INTO v_mem FROM company_memberships
  WHERE participant_id = p_participant_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION '% is not assigned to any company yet', v_part.full_name;
  END IF;

  SELECT * INTO v_comp FROM companies WHERE id = v_mem.company_id;

  IF v_sq.eligible_company_ids IS NOT NULL AND NOT (v_comp.id = ANY(v_sq.eligible_company_ids)) THEN
    RAISE EXCEPTION '% is not eligible for this side quest', v_comp.name;
  END IF;

  SELECT id INTO v_existing
  FROM side_quest_completions
  WHERE side_quest_id = p_side_quest_id
    AND company_id = v_comp.id
    AND status = 'active';

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'duplicate', TRUE,
      'message', format('%s has already completed "%s".', v_comp.name, v_sq.title)
    );
  END IF;

  INSERT INTO side_quest_completions (side_quest_id, company_id, company_points_awarded, status, recorded_by)
  VALUES (p_side_quest_id, v_comp.id, v_sq.company_points, 'active', auth.uid())
  RETURNING id INTO v_completion_id;

  INSERT INTO side_quest_contributors (completion_id, participant_id, individual_points_awarded)
  VALUES (v_completion_id, p_participant_id, v_sq.individual_points);

  INSERT INTO score_transactions (
    participant_id, category, source_type, source_id, points, company_id, department_id, status, awarded_by
  ) VALUES (
    p_participant_id, 'side_quest', 'side_quest_completion', v_completion_id,
    v_sq.individual_points, v_comp.id, v_mem.department_id, 'active', auth.uid()
  );

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(), get_my_role()::text, 'side_quest_completed', 'side_quest_completion', v_completion_id::text,
    jsonb_build_object('company_id', v_comp.id, 'participant_id', p_participant_id, 'company_points', v_sq.company_points, 'individual_points', v_sq.individual_points)
  );

  v_result := jsonb_build_object(
    'ok', TRUE,
    'duplicate', FALSE,
    'message', format('Recorded "%s" for %s (+%s individual pts to %s).', v_sq.title, v_comp.name, v_sq.individual_points, v_part.full_name)
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'complete_side_quest', v_result);
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION get_my_company()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pid UUID := get_my_participant_id();
  v_mem company_memberships%ROWTYPE;
  v_comp companies%ROWTYPE;
  v_phase TEXT := '';
  v_problem_url TEXT := '';
  v_is_ceo BOOLEAN := FALSE;
  v_departments JSONB;
  v_quests JSONB;
  v_raw_bonus INTEGER := 0;
  v_cap INTEGER := 10;
BEGIN
  IF v_pid IS NULL THEN
    RAISE EXCEPTION 'Unauthorised';
  END IF;

  SELECT value #>> '{}' INTO v_phase FROM event_settings WHERE key = 'sim_current_phase';
  SELECT value #>> '{}' INTO v_problem_url FROM event_settings WHERE key = 'problem_statement_url';
  SELECT COALESCE((value)::TEXT::INTEGER, 10) INTO v_cap FROM event_settings WHERE key = 'side_quest_company_cap';

  SELECT * INTO v_mem FROM company_memberships WHERE participant_id = v_pid AND is_active = TRUE LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'assigned', FALSE,
      'sim_current_phase', COALESCE(v_phase, ''),
      'problem_statement_url', COALESCE(v_problem_url, '')
    );
  END IF;

  SELECT * INTO v_comp FROM companies WHERE id = v_mem.company_id;

  SELECT EXISTS(
    SELECT 1 FROM executive_assignments
    WHERE company_id = v_comp.id AND participant_id = v_pid AND role = 'CEO' AND is_active = TRUE
  ) INTO v_is_ceo;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', d.id,
      'name', d.name,
      'description', d.description,
      'deliverables_summary', d.deliverables_summary,
      'is_mine', d.id = v_mem.department_id,
      'members', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'full_name', p.full_name,
            'exec_role', (
              SELECT ea.role::text FROM executive_assignments ea
              WHERE ea.company_id = v_comp.id AND ea.participant_id = p.id AND ea.is_active = TRUE
              LIMIT 1
            )
          ) ORDER BY p.full_name
        )
        FROM company_memberships cm2
        JOIN participants p ON p.id = cm2.participant_id
        WHERE cm2.company_id = v_comp.id AND cm2.department_id = d.id AND cm2.is_active = TRUE
      ), '[]'::jsonb)
    ) ORDER BY d.sort_order
  ), '[]'::jsonb)
  INTO v_departments
  FROM departments d;

  SELECT COALESCE(SUM(company_points_awarded), 0)::INTEGER
  INTO v_raw_bonus
  FROM side_quest_completions
  WHERE company_id = v_comp.id AND status = 'active';

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', sq.id,
      'title', sq.title,
      'description', sq.description,
      'difficulty', sq.difficulty::text,
      'company_points', sq.company_points,
      'individual_points', sq.individual_points,
      'completed', EXISTS(
        SELECT 1 FROM side_quest_completions sqc
        WHERE sqc.side_quest_id = sq.id AND sqc.company_id = v_comp.id AND sqc.status = 'active'
      )
    ) ORDER BY sq.difficulty, sq.title
  ), '[]'::jsonb)
  INTO v_quests
  FROM side_quests sq
  WHERE sq.is_active = TRUE
    AND (sq.eligible_company_ids IS NULL OR v_comp.id = ANY(sq.eligible_company_ids));

  RETURN jsonb_build_object(
    'assigned', TRUE,
    'company', jsonb_build_object(
      'id', v_comp.id,
      'code', v_comp.code,
      'name', v_comp.name,
      'description', v_comp.description,
      'workspace_url', v_comp.workspace_url,
      'is_completed', v_comp.is_completed,
      'completed_at', v_comp.completed_at
    ),
    'is_ceo', v_is_ceo,
    'sim_current_phase', COALESCE(v_phase, ''),
    'problem_statement_url', COALESCE(v_problem_url, ''),
    'departments', v_departments,
    'side_quests', v_quests,
    'side_quest_bonus', LEAST(v_cap, v_raw_bonus),
    'side_quest_cap', v_cap
  );
END;
$$;

-- Seed 5 sample side quests
INSERT INTO side_quests (code, title, description, difficulty, company_points, individual_points) VALUES
  ('SQ-1', 'Spot the AI Image', 'Identify the AI-generated image from a set of examples.', 'easy', 5, 5),
  ('SQ-2', 'Fix the Weak Prompt', 'Rewrite a poorly structured prompt to meet precision criteria.', 'easy', 5, 5),
  ('SQ-3', 'Hallucination Hunt', 'Find factual errors in a short AI-generated response.', 'medium', 10, 10),
  ('SQ-4', 'Data Interpretation Sprint', 'Solve a short data interpretation problem.', 'medium', 10, 10),
  ('SQ-5', 'Privacy & Safety Audit', 'Identify a security or privacy flaw in a proposed AI workflow.', 'hard', 20, 20)
ON CONFLICT (code) DO NOTHING;
