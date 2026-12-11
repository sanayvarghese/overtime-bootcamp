-- 0007_passport_rpcs.sql
-- Transactional RPCs for participant search, passport resolution, assignment, replacement & activation reset

CREATE OR REPLACE FUNCTION search_participants(p_query TEXT DEFAULT '')
RETURNS TABLE (
  id UUID,
  registration_id TEXT,
  booking_id TEXT,
  full_name TEXT,
  email TEXT,
  phone TEXT,
  college TEXT,
  current_passport TEXT,
  activated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_q TEXT := TRIM(COALESCE(p_query, ''));
  v_phone TEXT := RIGHT(REGEXP_REPLACE(v_q, '\D', '', 'g'), 10);
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('registration')) THEN
    RAISE EXCEPTION 'Unauthorised: registration permission required';
  END IF;

  IF v_q = '' THEN
    RETURN QUERY
    SELECT p.id, p.registration_id, p.booking_id, p.full_name, p.email, p.phone, p.college, p.current_passport, p.activated_at
    FROM participants p
    ORDER BY p.created_at DESC
    LIMIT 25;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT p.id, p.registration_id, p.booking_id, p.full_name, p.email, p.phone, p.college, p.current_passport, p.activated_at
  FROM participants p
  WHERE p.full_name ILIKE '%' || v_q || '%'
     OR p.registration_id ILIKE '%' || v_q || '%'
     OR COALESCE(p.booking_id, '') ILIKE '%' || v_q || '%'
     OR COALESCE(p.email_lower, '') ILIKE '%' || LOWER(v_q) || '%'
     OR COALESCE(p.current_passport, '') ILIKE '%' || UPPER(v_q) || '%'
     OR (LENGTH(v_phone) >= 4 AND COALESCE(p.phone_norm, '') LIKE '%' || v_phone || '%')
  ORDER BY p.full_name ASC
  LIMIT 25;
END;
$$;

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
BEGIN
  IF NOT (is_organiser() OR is_volunteer()) THEN
    RAISE EXCEPTION 'Unauthorised: staff access required';
  END IF;

  IF v_num = '' THEN
    RETURN jsonb_build_object('status', 'invalid', 'message', 'Passport number is empty.');
  END IF;

  SELECT * INTO v_inv FROM passports WHERE passport_number = v_num;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'invalid', 'passport_number', v_num, 'message', 'Passport number does not exist in inventory.');
  END IF;

  SELECT * INTO v_assign FROM passport_assignments WHERE passport_number = v_num;
  IF NOT FOUND THEN
    IF v_inv.status = 'available' THEN
      RETURN jsonb_build_object('status', 'available', 'passport_number', v_num, 'message', 'Passport is valid and unassigned.');
    END IF;
    RETURN jsonb_build_object('status', v_inv.status::text, 'passport_number', v_num, 'message', 'Passport is not available.');
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = v_assign.participant_id;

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

CREATE OR REPLACE FUNCTION assign_passport(
  p_participant_id UUID,
  p_passport_number TEXT,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_num TEXT := UPPER(TRIM(COALESCE(p_passport_number, '')));
  v_part participants%ROWTYPE;
  v_inv passports%ROWTYPE;
  v_existing_active UUID;
  v_cached JSONB;
  v_result JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('registration')) THEN
    RAISE EXCEPTION 'Unauthorised: registration permission required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT response INTO v_cached FROM idempotency_keys WHERE key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_cached;
    END IF;
  END IF;

  IF v_num = '' THEN
    RAISE EXCEPTION 'Passport number cannot be empty';
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = p_participant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  SELECT id INTO v_existing_active
  FROM passport_assignments
  WHERE participant_id = p_participant_id AND status = 'active';
  IF FOUND THEN
    RAISE EXCEPTION 'Participant already has an active passport (%). Use replacement instead.', v_part.current_passport;
  END IF;

  SELECT * INTO v_inv FROM passports WHERE passport_number = v_num FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Passport number % is not in inventory', v_num;
  END IF;
  IF v_inv.status <> 'available' THEN
    RAISE EXCEPTION 'Passport % is already % and cannot be assigned', v_num, v_inv.status;
  END IF;

  INSERT INTO passport_assignments (participant_id, passport_number, status, assigned_by)
  VALUES (p_participant_id, v_num, 'active', auth.uid());

  UPDATE passports SET status = 'assigned', updated_at = NOW() WHERE passport_number = v_num;
  UPDATE participants SET current_passport = v_num, updated_at = NOW() WHERE id = p_participant_id;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'passport_assigned',
    'participant',
    p_participant_id::text,
    jsonb_build_object('passport_number', v_num, 'registration_id', v_part.registration_id)
  );

  v_result := jsonb_build_object(
    'ok', TRUE,
    'participant_id', p_participant_id,
    'passport_number', v_num,
    'full_name', v_part.full_name
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'assign_passport', v_result);
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION replace_passport(
  p_participant_id UUID,
  p_new_passport_number TEXT,
  p_reason TEXT,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_num TEXT := UPPER(TRIM(COALESCE(p_new_passport_number, '')));
  v_reason TEXT := TRIM(COALESCE(p_reason, 'Lost or damaged passport'));
  v_part participants%ROWTYPE;
  v_new_inv passports%ROWTYPE;
  v_old_assign passport_assignments%ROWTYPE;
  v_cached JSONB;
  v_result JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('registration')) THEN
    RAISE EXCEPTION 'Unauthorised: registration permission required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT response INTO v_cached FROM idempotency_keys WHERE key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_cached;
    END IF;
  END IF;

  IF v_new_num = '' THEN
    RAISE EXCEPTION 'New passport number cannot be empty';
  END IF;
  IF v_reason = '' THEN
    v_reason := 'Lost or damaged passport';
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = p_participant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  SELECT * INTO v_new_inv FROM passports WHERE passport_number = v_new_num FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'New passport number % is not in inventory', v_new_num;
  END IF;
  IF v_new_inv.status <> 'available' THEN
    RAISE EXCEPTION 'New passport % is already % and cannot be used', v_new_num, v_new_inv.status;
  END IF;

  SELECT * INTO v_old_assign
  FROM passport_assignments
  WHERE participant_id = p_participant_id AND status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant does not have an active passport to replace. Use Assign Passport instead.';
  END IF;

  UPDATE passport_assignments
  SET status = 'replaced',
      revoked_at = NOW(),
      revoked_by = auth.uid(),
      replacement_reason = v_reason
  WHERE id = v_old_assign.id;

  UPDATE passports SET status = 'replaced', updated_at = NOW()
  WHERE passport_number = v_old_assign.passport_number;

  INSERT INTO passport_assignments (
    participant_id,
    passport_number,
    status,
    assigned_by,
    replacement_reason,
    previous_passport_number
  )
  VALUES (
    p_participant_id,
    v_new_num,
    'active',
    auth.uid(),
    v_reason,
    v_old_assign.passport_number
  );

  UPDATE passports SET status = 'assigned', updated_at = NOW()
  WHERE passport_number = v_new_num;

  -- Preserve auth_user_id, scores, attendance, company/dept; ONLY update current_passport
  UPDATE participants SET current_passport = v_new_num, updated_at = NOW()
  WHERE id = p_participant_id;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, before_state, after_state, reason)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'passport_replaced',
    'participant',
    p_participant_id::text,
    jsonb_build_object('passport_number', v_old_assign.passport_number),
    jsonb_build_object('passport_number', v_new_num),
    v_reason
  );

  v_result := jsonb_build_object(
    'ok', TRUE,
    'participant_id', p_participant_id,
    'previous_passport', v_old_assign.passport_number,
    'new_passport', v_new_num,
    'full_name', v_part.full_name
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'replace_passport', v_result);
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION reset_participant_activation(p_participant_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_part participants%ROWTYPE;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('registration')) THEN
    RAISE EXCEPTION 'Unauthorised: registration permission required';
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = p_participant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  UPDATE participants
  SET activated_at = NULL,
      must_change_password = TRUE,
      updated_at = NOW()
  WHERE id = p_participant_id;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, reason)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'participant_activation_reset',
    'participant',
    p_participant_id::text,
    'Reset by registration desk'
  );

  RETURN jsonb_build_object('ok', TRUE, 'participant_id', p_participant_id);
END;
$$;
