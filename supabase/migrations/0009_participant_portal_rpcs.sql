-- 0009_participant_portal_rpcs.sql
-- Participant-scoped RPCs: private standing (own rank only), single-call dashboard, workshop enrollment

CREATE OR REPLACE FUNCTION get_my_standing()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pid UUID := get_my_participant_id();
  v_total_points INTEGER := 0;
  v_rank INTEGER := 1;
  v_total_participants INTEGER := 0;
BEGIN
  IF v_pid IS NULL THEN
    RAISE EXCEPTION 'Unauthorised: participant record not found';
  END IF;

  WITH totals AS (
    SELECT
      p.id,
      COALESCE(SUM(st.points), 0)::INTEGER AS pts
    FROM participants p
    LEFT JOIN score_transactions st
      ON st.participant_id = p.id
      AND st.status = 'active'
    WHERE p.is_excluded = FALSE
    GROUP BY p.id
  ),
  ranked AS (
    SELECT
      id,
      pts,
      RANK() OVER (ORDER BY pts DESC)::INTEGER AS rnk,
      COUNT(*) OVER ()::INTEGER AS total_cnt
    FROM totals
  )
  SELECT pts, rnk, total_cnt
  INTO v_total_points, v_rank, v_total_participants
  FROM ranked
  WHERE id = v_pid;

  RETURN jsonb_build_object(
    'total_points', COALESCE(v_total_points, 0),
    'rank', COALESCE(v_rank, 1),
    'total_participants', COALESCE(v_total_participants, 0)
  );
END;
$$;

CREATE OR REPLACE FUNCTION get_my_dashboard()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pid UUID := get_my_participant_id();
  v_part participants%ROWTYPE;
  v_standing JSONB;
  v_req_workshops INTEGER := 2;
  v_verified_ws INTEGER := 0;
  v_pending_ws INTEGER := 0;
  v_cert_status TEXT := 'not_yet_eligible';
  v_workshops JSONB;
  v_carnival_completed INTEGER := 0;
  v_carnival_total INTEGER := 0;
  v_carnival_points INTEGER := 0;
  v_company JSONB := NULL;
  v_sponsors JSONB;
BEGIN
  IF v_pid IS NULL THEN
    RAISE EXCEPTION 'Unauthorised: participant record not found';
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = v_pid;
  v_standing := get_my_standing();

  SELECT COALESCE((value)::TEXT::INTEGER, 2)
  INTO v_req_workshops
  FROM event_settings
  WHERE key = 'cert_required_workshops';

  SELECT
    COUNT(*) FILTER (WHERE wa.verification = 'verified')::INTEGER,
    COUNT(*) FILTER (WHERE wa.verification = 'pending')::INTEGER
  INTO v_verified_ws, v_pending_ws
  FROM workshop_attendance wa
  WHERE wa.participant_id = v_pid AND wa.status = 'active';

  IF v_verified_ws >= v_req_workshops THEN
    v_cert_status := 'eligible';
  ELSIF (v_verified_ws + v_pending_ws) >= v_req_workshops THEN
    v_cert_status := 'pending_verification';
  ELSE
    v_cert_status := 'not_yet_eligible';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', w.id,
      'code', w.code,
      'title', w.title,
      'description', w.description,
      'resource_person', w.resource_person,
      'venue', w.venue,
      'starts_at', w.starts_at,
      'ends_at', w.ends_at,
      'points', w.points,
      'enrolled', EXISTS(
        SELECT 1 FROM workshop_enrollments we
        WHERE we.workshop_id = w.id AND we.participant_id = v_pid
      ),
      'attendance_status', COALESCE(
        (SELECT wa.verification::text FROM workshop_attendance wa
         WHERE wa.workshop_id = w.id AND wa.participant_id = v_pid AND wa.status = 'active'
         LIMIT 1),
        'not_attended'
      )
    ) ORDER BY w.code
  ), '[]'::jsonb)
  INTO v_workshops
  FROM workshops w
  WHERE w.is_active = TRUE;

  SELECT COUNT(*)::INTEGER INTO v_carnival_total FROM stalls WHERE is_active = TRUE;
  SELECT
    COUNT(DISTINCT cc.stall_id)::INTEGER,
    COALESCE(SUM(cc.points_awarded), 0)::INTEGER
  INTO v_carnival_completed, v_carnival_points
  FROM carnival_completions cc
  WHERE cc.participant_id = v_pid AND cc.status = 'active';

  SELECT jsonb_build_object(
    'id', c.id,
    'code', c.code,
    'name', c.name,
    'department_name', d.name,
    'executives', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object('role', ea.role::text, 'full_name', ep.full_name)
        ORDER BY ea.role
      )
      FROM executive_assignments ea
      JOIN participants ep ON ep.id = ea.participant_id
      WHERE ea.company_id = c.id AND ea.is_active = TRUE
    ), '[]'::jsonb)
  )
  INTO v_company
  FROM company_memberships cm
  JOIN companies c ON c.id = cm.company_id
  JOIN departments d ON d.id = cm.department_id
  WHERE cm.participant_id = v_pid AND cm.is_active = TRUE
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'name', s.name,
      'tier_label', s.tier_label,
      'logo_url', s.logo_url,
      'target_url', s.target_url
    ) ORDER BY s.display_priority ASC
  ), '[]'::jsonb)
  INTO v_sponsors
  FROM sponsor_assets s
  WHERE s.is_active = TRUE;

  RETURN jsonb_build_object(
    'participant', jsonb_build_object(
      'id', v_part.id,
      'full_name', v_part.full_name,
      'registration_id', v_part.registration_id,
      'current_passport', v_part.current_passport,
      'college', v_part.college
    ),
    'standing', v_standing,
    'certificate', jsonb_build_object(
      'required_workshops', v_req_workshops,
      'verified_count', v_verified_ws,
      'pending_count', v_pending_ws,
      'status', v_cert_status
    ),
    'workshops', v_workshops,
    'carnival', jsonb_build_object(
      'completed_stalls', v_carnival_completed,
      'total_stalls', v_carnival_total,
      'total_points', v_carnival_points
    ),
    'company', v_company,
    'sponsors', v_sponsors
  );
END;
$$;

CREATE OR REPLACE FUNCTION toggle_workshop_enrollment(p_workshop_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pid UUID := get_my_participant_id();
  v_existing UUID;
BEGIN
  IF v_pid IS NULL THEN
    RAISE EXCEPTION 'Unauthorised';
  END IF;

  SELECT id INTO v_existing
  FROM workshop_enrollments
  WHERE workshop_id = p_workshop_id AND participant_id = v_pid;

  IF FOUND THEN
    DELETE FROM workshop_enrollments WHERE id = v_existing;
    RETURN jsonb_build_object('enrolled', FALSE);
  ELSE
    INSERT INTO workshop_enrollments (workshop_id, participant_id)
    VALUES (p_workshop_id, v_pid);
    RETURN jsonb_build_object('enrolled', TRUE);
  END IF;
END;
$$;
