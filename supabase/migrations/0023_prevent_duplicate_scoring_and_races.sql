-- 0023_prevent_duplicate_scoring_and_races.sql
-- Hardens all scoring and attendance RPCs against double-clicks and concurrent multi-volunteer submissions:
-- 1. Unique partial indexes on activity_completions (individual & team)
-- 2. Row-level FOR UPDATE locks on participants / companies before checking duplicates
-- 3. Graceful duplicate JSON responses on unique_violation (23505)
-- 4. Safe ON CONFLICT DO NOTHING on idempotency_keys

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_activity_participant
  ON activity_completions (activity_id, participant_id)
  WHERE status = 'active' AND participant_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_activity_company
  ON activity_completions (activity_id, company_id)
  WHERE status = 'active' AND company_id IS NOT NULL;

CREATE OR REPLACE FUNCTION record_workshop_attendance(
  p_workshop_id UUID,
  p_participant_id UUID,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ws workshops%ROWTYPE;
  v_part participants%ROWTYPE;
  v_existing UUID;
  v_att_id UUID;
  v_cached JSONB;
  v_result JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('workshop')) THEN
    RAISE EXCEPTION 'Unauthorised: workshop permission required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT response INTO v_cached FROM idempotency_keys WHERE key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_cached;
    END IF;
  END IF;

  SELECT * INTO v_ws FROM workshops WHERE id = p_workshop_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workshop not found or inactive';
  END IF;

  -- Lock participant row to serialize concurrent submissions by multiple volunteers
  SELECT * INTO v_part FROM participants WHERE id = p_participant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  SELECT id INTO v_existing
  FROM workshop_attendance
  WHERE workshop_id = p_workshop_id
    AND participant_id = p_participant_id
    AND status = 'active';

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'duplicate', TRUE,
      'message', format('%s is already marked present for %s.', v_part.full_name, v_ws.title)
    );
  END IF;

  INSERT INTO workshop_attendance (workshop_id, participant_id, verification, status, recorded_by)
  VALUES (p_workshop_id, p_participant_id, 'verified', 'active', auth.uid())
  RETURNING id INTO v_att_id;

  INSERT INTO score_transactions (
    participant_id, category, source_type, source_id, points, status, awarded_by
  ) VALUES (
    p_participant_id, 'workshop', 'workshop_attendance', v_att_id, v_ws.points, 'active', auth.uid()
  );

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'workshop_attendance_recorded',
    'workshop_attendance',
    v_att_id::text,
    jsonb_build_object('workshop_id', p_workshop_id, 'participant_id', p_participant_id, 'points', v_ws.points)
  );

  v_result := jsonb_build_object(
    'ok', TRUE,
    'duplicate', FALSE,
    'attendance_id', v_att_id,
    'points', v_ws.points,
    'message', format('Recorded attendance for %s (+%s pts).', v_part.full_name, v_ws.points)
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'record_workshop_attendance', v_result)
    ON CONFLICT (key) DO NOTHING;
  END IF;

  RETURN v_result;
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'duplicate', TRUE,
      'message', format('%s is already marked present for %s.', COALESCE(v_part.full_name, 'Participant'), COALESCE(v_ws.title, 'workshop'))
    );
END;
$$;

CREATE OR REPLACE FUNCTION complete_workshop_by_qr(
  p_workshop_id UUID,
  p_qr_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pid UUID := get_my_participant_id();
  v_ws workshops%ROWTYPE;
  v_existing UUID;
  v_att_id UUID;
  v_token TEXT := UPPER(TRIM(COALESCE(p_qr_token, '')));
BEGIN
  IF v_pid IS NULL THEN
    RAISE EXCEPTION 'Unauthorised: participant account required';
  END IF;

  SELECT * INTO v_ws FROM workshops WHERE id = p_workshop_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workshop not found or inactive';
  END IF;

  IF v_ws.completion_qr_token IS NULL OR UPPER(TRIM(v_ws.completion_qr_token)) <> v_token THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'message', 'Invalid workshop QR code. Please scan the official QR displayed at the workshop.'
    );
  END IF;

  -- Lock participant row to serialize concurrent scans/clicks
  PERFORM 1 FROM participants WHERE id = v_pid FOR UPDATE;

  SELECT id INTO v_existing
  FROM workshop_attendance
  WHERE workshop_id = p_workshop_id
    AND participant_id = v_pid
    AND status = 'active';

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'duplicate', TRUE,
      'message', format('You have already completed %s.', v_ws.title)
    );
  END IF;

  INSERT INTO workshop_attendance (workshop_id, participant_id, verification, status, recorded_by)
  VALUES (p_workshop_id, v_pid, 'verified', 'active', auth.uid())
  RETURNING id INTO v_att_id;

  INSERT INTO score_transactions (
    participant_id, category, source_type, source_id, points, status, awarded_by
  ) VALUES (
    v_pid, 'workshop', 'workshop_attendance', v_att_id, v_ws.points, 'active', auth.uid()
  );

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(),
    'participant',
    'workshop_completed_via_qr',
    'workshop_attendance',
    v_att_id::text,
    jsonb_build_object('workshop_id', p_workshop_id, 'participant_id', v_pid, 'points', v_ws.points)
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'attendance_id', v_att_id,
    'points', v_ws.points,
    'message', format('%s marked completed (+%s pts)!', v_ws.title, v_ws.points)
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'duplicate', TRUE,
      'message', format('You have already completed %s.', COALESCE(v_ws.title, 'this workshop'))
    );
END;
$$;

CREATE OR REPLACE FUNCTION record_carnival_result(
  p_stall_id UUID,
  p_participant_id UUID,
  p_tier_code TEXT,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stall stalls%ROWTYPE;
  v_part participants%ROWTYPE;
  v_tier performance_tiers%ROWTYPE;
  v_points INTEGER;
  v_existing UUID;
  v_comp_id UUID;
  v_cached JSONB;
  v_result JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('stall')) THEN
    RAISE EXCEPTION 'Unauthorised: stall permission required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT response INTO v_cached FROM idempotency_keys WHERE key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_cached;
    END IF;
  END IF;

  SELECT * INTO v_stall FROM stalls WHERE id = p_stall_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stall not found or inactive';
  END IF;

  -- Lock participant row to serialize concurrent submissions by multiple volunteers
  SELECT * INTO v_part FROM participants WHERE id = p_participant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  SELECT * INTO v_tier FROM performance_tiers WHERE code = p_tier_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid performance tier: %', p_tier_code;
  END IF;

  IF NOT v_stall.is_repeatable THEN
    SELECT id INTO v_existing
    FROM carnival_completions
    WHERE stall_id = p_stall_id
      AND participant_id = p_participant_id
      AND status = 'active';

    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', FALSE,
        'duplicate', TRUE,
        'message', format('%s has already been scored at Stall #%s (%s).', v_part.full_name, v_stall.stall_number, v_stall.role_title)
      );
    END IF;
  END IF;

  v_points := COALESCE(
    (v_stall.tier_points_override ->> p_tier_code)::INTEGER,
    v_tier.default_points
  );

  INSERT INTO carnival_completions (stall_id, participant_id, tier_id, points_awarded, status, recorded_by)
  VALUES (p_stall_id, p_participant_id, v_tier.id, v_points, 'active', auth.uid())
  RETURNING id INTO v_comp_id;

  INSERT INTO score_transactions (
    participant_id, category, source_type, source_id, points, performance_tier, status, awarded_by
  ) VALUES (
    p_participant_id, 'carnival', 'carnival_completion', v_comp_id, v_points, v_tier.label, 'active', auth.uid()
  );

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'carnival_result_recorded',
    'carnival_completion',
    v_comp_id::text,
    jsonb_build_object('stall_id', p_stall_id, 'participant_id', p_participant_id, 'tier', v_tier.code, 'points', v_points)
  );

  v_result := jsonb_build_object(
    'ok', TRUE,
    'duplicate', FALSE,
    'completion_id', v_comp_id,
    'points', v_points,
    'tier', v_tier.label,
    'message', format('Awarded %s (%s, +%s pts) to %s.', v_stall.role_title, v_tier.label, v_points, v_part.full_name)
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'record_carnival_result', v_result)
    ON CONFLICT (key) DO NOTHING;
  END IF;

  RETURN v_result;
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

  -- Lock company row to serialize concurrent submissions for the same team
  SELECT * INTO v_comp FROM companies WHERE id = v_mem.company_id FOR UPDATE;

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
    VALUES (p_idempotency_key, auth.uid(), 'complete_side_quest', v_result)
    ON CONFLICT (key) DO NOTHING;
  END IF;

  RETURN v_result;
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'duplicate', TRUE,
      'message', format('%s has already completed "%s".', COALESCE(v_comp.name, 'Company'), COALESCE(v_sq.title, 'side quest'))
    );
END;
$$;

CREATE OR REPLACE FUNCTION award_activity_points(
  p_activity_id UUID,
  p_participant_id UUID DEFAULT NULL,
  p_company_id UUID DEFAULT NULL,
  p_points INTEGER DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_act event_activities%ROWTYPE;
  v_pts INTEGER;
  v_comp_id UUID;
  v_existing UUID;
  v_part participants%ROWTYPE;
  v_comp companies%ROWTYPE;
  v_cached JSONB;
  v_result JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('activity')) THEN
    RAISE EXCEPTION 'Unauthorised: activity permission required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT response INTO v_cached FROM idempotency_keys WHERE key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_cached;
    END IF;
  END IF;

  SELECT * INTO v_act FROM event_activities WHERE id = p_activity_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found or inactive';
  END IF;

  v_pts := COALESCE(p_points, v_act.default_points);

  IF p_participant_id IS NOT NULL THEN
    -- Lock participant row to serialize concurrent submissions by multiple volunteers
    SELECT * INTO v_part FROM participants WHERE id = p_participant_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Participant not found';
    END IF;

    SELECT id INTO v_existing
    FROM activity_completions
    WHERE activity_id = p_activity_id
      AND participant_id = p_participant_id
      AND status = 'active';

    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', FALSE,
        'duplicate', TRUE,
        'message', format('%s has already been awarded points for %s.', v_part.full_name, v_act.title)
      );
    END IF;

    INSERT INTO activity_completions (activity_id, participant_id, points_awarded, status, recorded_by, notes)
    VALUES (p_activity_id, p_participant_id, v_pts, 'active', auth.uid(), p_notes)
    RETURNING id INTO v_comp_id;

    INSERT INTO score_transactions (
      participant_id, category, source_type, source_id, points, status, awarded_by
    ) VALUES (
      p_participant_id, v_act.category, 'activity_completion', v_comp_id, v_pts, 'active', auth.uid()
    );

    INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
    VALUES (
      auth.uid(), get_my_role()::text, 'activity_points_awarded', 'participant', p_participant_id::text,
      jsonb_build_object('activity', v_act.title, 'points', v_pts, 'participant_name', v_part.full_name)
    );

    v_result := jsonb_build_object(
      'ok', TRUE,
      'duplicate', FALSE,
      'message', format('Awarded +%s pts to %s for %s.', v_pts, v_part.full_name, v_act.title)
    );
  ELSIF p_company_id IS NOT NULL THEN
    -- Lock company row to serialize concurrent submissions by multiple volunteers
    SELECT * INTO v_comp FROM companies WHERE id = p_company_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Company not found';
    END IF;

    SELECT id INTO v_existing
    FROM activity_completions
    WHERE activity_id = p_activity_id
      AND company_id = p_company_id
      AND status = 'active';

    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', FALSE,
        'duplicate', TRUE,
        'message', format('%s has already been awarded points for %s.', v_comp.name, v_act.title)
      );
    END IF;

    INSERT INTO activity_completions (activity_id, company_id, points_awarded, status, recorded_by, notes)
    VALUES (p_activity_id, p_company_id, v_pts, 'active', auth.uid(), p_notes)
    RETURNING id INTO v_comp_id;

    INSERT INTO company_score_components (company_id, component, points, source_id, notes, created_by)
    VALUES (p_company_id, v_act.category, v_pts, v_comp_id, p_notes, auth.uid());

    INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
    VALUES (
      auth.uid(), get_my_role()::text, 'team_activity_points_awarded', 'company', p_company_id::text,
      jsonb_build_object('activity', v_act.title, 'points', v_pts)
    );

    v_result := jsonb_build_object(
      'ok', TRUE,
      'duplicate', FALSE,
      'message', format('Awarded +%s team pts for %s.', v_pts, v_act.title)
    );
  ELSE
    RAISE EXCEPTION 'Either participant or company must be specified';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'award_activity_points', v_result)
    ON CONFLICT (key) DO NOTHING;
  END IF;

  RETURN v_result;
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'duplicate', TRUE,
      'message', format('Points for %s have already been awarded.', COALESCE(v_act.title, 'this activity'))
    );
END;
$$;
