-- 0016_actor_logging_and_views.sql
-- Log every QR scan and activity score with the acting volunteer/staff, and expose actor names in admin views

CREATE OR REPLACE FUNCTION resolve_passport(p_passport_number TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_num TEXT := UPPER(TRIM(COALESCE(p_passport_number, '')));
  v_inv passports%ROWTYPE;
  v_assign passport_assignments%ROWTYPE;
  v_part participants%ROWTYPE;
  v_res JSONB;
BEGIN
  IF NOT (is_organiser() OR is_volunteer()) THEN
    RAISE EXCEPTION 'Unauthorised: staff access required';
  END IF;

  IF v_num = '' THEN
    RETURN jsonb_build_object('status', 'invalid', 'message', 'Passport number is empty.');
  END IF;

  SELECT * INTO v_inv FROM passports WHERE passport_number = v_num;
  IF NOT FOUND THEN
    INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
    VALUES (auth.uid(), get_my_role()::text, 'passport_qr_scanned_invalid', 'passport', v_num, jsonb_build_object('status', 'invalid'));
    RETURN jsonb_build_object('status', 'invalid', 'passport_number', v_num, 'message', 'Passport number does not exist in inventory.');
  END IF;

  SELECT * INTO v_assign FROM passport_assignments WHERE passport_number = v_num;
  IF NOT FOUND THEN
    INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
    VALUES (auth.uid(), get_my_role()::text, 'passport_qr_scanned', 'passport', v_num, jsonb_build_object('status', v_inv.status::text));
    IF v_inv.status = 'available' THEN
      RETURN jsonb_build_object('status', 'available', 'passport_number', v_num, 'message', 'Passport is valid and unassigned.');
    END IF;
    RETURN jsonb_build_object('status', v_inv.status::text, 'passport_number', v_num, 'message', 'Passport is not available.');
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = v_assign.participant_id;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'passport_qr_scanned',
    'participant',
    v_part.id::text,
    jsonb_build_object('passport_number', v_num, 'assignment_status', v_assign.status::text, 'participant_name', v_part.full_name)
  );

  RETURN jsonb_build_object(
    'status', v_assign.status::text,
    'passport_number', v_num,
    'participant', jsonb_build_object(
      'id', v_part.id,
      'registration_id', v_part.registration_id,
      'booking_id', v_part.booking_id,
      'full_name', v_part.full_name,
      'college', v_part.college,
      'phone', v_part.phone,
      'current_passport', v_part.current_passport
    )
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
  v_part participants%ROWTYPE;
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
    SELECT * INTO v_part FROM participants WHERE id = p_participant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Participant not found';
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
      'message', format('Awarded +%s pts to %s for %s.', v_pts, v_part.full_name, v_act.title)
    );
  ELSIF p_company_id IS NOT NULL THEN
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
      'message', format('Awarded +%s team pts for %s.', v_pts, v_act.title)
    );
  ELSE
    RAISE EXCEPTION 'Either participant or company must be specified';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'award_activity_points', v_result);
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION get_audit_logs_with_actors(p_limit INTEGER DEFAULT 150)
RETURNS TABLE (
  id UUID,
  actor_name TEXT,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT,
  entity_type TEXT,
  entity_id TEXT,
  after_state JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  RETURN QUERY
  SELECT
    al.id,
    pr.full_name AS actor_name,
    pr.email AS actor_email,
    al.actor_role,
    al.action,
    al.entity_type,
    al.entity_id,
    al.after_state,
    al.reason,
    al.created_at
  FROM audit_logs al
  LEFT JOIN profiles pr ON pr.id = al.actor_user_id
  ORDER BY al.created_at DESC
  LIMIT p_limit;
END;
$$;

CREATE OR REPLACE FUNCTION get_score_transactions_with_actors(p_limit INTEGER DEFAULT 150)
RETURNS TABLE (
  id UUID,
  participant_name TEXT,
  current_passport TEXT,
  category TEXT,
  points INTEGER,
  performance_tier TEXT,
  status TEXT,
  reason TEXT,
  awarded_by_name TEXT,
  awarded_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  RETURN QUERY
  SELECT
    st.id,
    p.full_name AS participant_name,
    p.current_passport,
    st.category,
    st.points,
    st.performance_tier,
    st.status::text,
    st.reason,
    COALESCE(pr.full_name, 'System') AS awarded_by_name,
    st.awarded_at
  FROM score_transactions st
  JOIN participants p ON p.id = st.participant_id
  LEFT JOIN profiles pr ON pr.id = st.awarded_by
  ORDER BY st.awarded_at DESC
  LIMIT p_limit;
END;
$$;

CREATE OR REPLACE FUNCTION get_passport_history_with_actors(p_limit INTEGER DEFAULT 200)
RETURNS TABLE (
  id UUID,
  participant_name TEXT,
  registration_id TEXT,
  passport_number TEXT,
  previous_passport_number TEXT,
  status TEXT,
  replacement_reason TEXT,
  assigned_by_name TEXT,
  revoked_by_name TEXT,
  assigned_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  RETURN QUERY
  SELECT
    pa.id,
    p.full_name AS participant_name,
    p.registration_id,
    pa.passport_number,
    pa.previous_passport_number,
    pa.status::text,
    pa.replacement_reason,
    COALESCE(ap.full_name, 'Seed/System') AS assigned_by_name,
    rp.full_name AS revoked_by_name,
    pa.assigned_at,
    pa.revoked_at
  FROM passport_assignments pa
  JOIN participants p ON p.id = pa.participant_id
  LEFT JOIN profiles ap ON ap.id = pa.assigned_by
  LEFT JOIN profiles rp ON rp.id = pa.revoked_by
  ORDER BY pa.assigned_at DESC
  LIMIT p_limit;
END;
$$;
