-- 0010_workshop_self_qr.sql
-- Allow participants to scan a workshop's completion QR code to mark verified attendance

ALTER TABLE workshops
  ADD COLUMN IF NOT EXISTS completion_qr_token TEXT;

UPDATE workshops
SET completion_qr_token = UPPER(code) || '-OVT26'
WHERE completion_qr_token IS NULL AND code IS NOT NULL;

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
END;
$$;
