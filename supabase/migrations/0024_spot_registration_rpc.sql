-- 0024_spot_registration_rpc.sql
-- Transactional RPC for spot-registering walk-in participants (with optional immediate passport linking)

CREATE SEQUENCE IF NOT EXISTS spot_reg_seq START 1;

CREATE OR REPLACE FUNCTION spot_register_participant(
  p_full_name TEXT,
  p_phone TEXT,
  p_email TEXT DEFAULT NULL,
  p_college TEXT DEFAULT NULL,
  p_booking_id TEXT DEFAULT NULL,
  p_passport_number TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT := TRIM(COALESCE(p_full_name, ''));
  v_phone TEXT := TRIM(COALESCE(p_phone, ''));
  v_phone_norm TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_phone, ''), '\D', '', 'g'), 10);
  v_email TEXT := NULLIF(TRIM(COALESCE(p_email, '')), '');
  v_email_lower TEXT := LOWER(NULLIF(TRIM(COALESCE(p_email, '')), ''));
  v_college TEXT := NULLIF(TRIM(COALESCE(p_college, '')), '');
  v_booking_id TEXT := NULLIF(TRIM(COALESCE(p_booking_id, '')), '');
  v_passport TEXT := NULLIF(UPPER(TRIM(COALESCE(p_passport_number, ''))), '');
  v_existing participants%ROWTYPE;
  v_reg_id TEXT;
  v_part participants%ROWTYPE;
  v_inv passports%ROWTYPE;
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

  IF LENGTH(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name must be at least 2 characters.';
  END IF;

  IF LENGTH(v_phone_norm) < 10 THEN
    RAISE EXCEPTION 'A valid 10-digit phone number is required.';
  END IF;

  -- Prevent duplicate spot registration by phone or email
  SELECT * INTO v_existing
  FROM participants
  WHERE phone_norm = v_phone_norm
     OR (v_email_lower IS NOT NULL AND email_lower = v_email_lower)
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Participant already registered: % (%). Search for them in the list instead.', v_existing.full_name, v_existing.registration_id;
  END IF;

  -- Generate unique SPOT-XXXX registration ID
  LOOP
    v_reg_id := 'SPOT-' || LPAD(nextval('spot_reg_seq')::text, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM participants WHERE registration_id = v_reg_id);
  END LOOP;

  INSERT INTO participants (
    registration_id,
    booking_id,
    full_name,
    email,
    phone,
    phone_norm,
    college,
    metadata
  ) VALUES (
    v_reg_id,
    v_booking_id,
    v_name,
    v_email,
    v_phone,
    v_phone_norm,
    v_college,
    jsonb_build_object('spot_registered', TRUE, 'registered_by', auth.uid())
  )
  RETURNING * INTO v_part;

  IF v_passport IS NOT NULL THEN
    SELECT * INTO v_inv FROM passports WHERE passport_number = v_passport FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Passport number % is not in inventory.', v_passport;
    END IF;

    IF v_inv.status <> 'available' THEN
      RAISE EXCEPTION 'Passport % is % and cannot be assigned.', v_passport, v_inv.status;
    END IF;

    INSERT INTO passport_assignments (
      participant_id, passport_number, status, assigned_by
    ) VALUES (
      v_part.id, v_passport, 'active', auth.uid()
    );

    UPDATE passports
    SET status = 'assigned', updated_at = NOW()
    WHERE passport_number = v_passport;

    UPDATE participants
    SET current_passport = v_passport, updated_at = NOW()
    WHERE id = v_part.id
    RETURNING * INTO v_part;
  END IF;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'spot_participant_registered',
    'participant',
    v_part.id::text,
    jsonb_build_object(
      'registration_id', v_part.registration_id,
      'full_name', v_part.full_name,
      'phone', v_part.phone,
      'passport_number', v_part.current_passport
    )
  );

  v_result := jsonb_build_object(
    'ok', TRUE,
    'participant', jsonb_build_object(
      'id', v_part.id,
      'registration_id', v_part.registration_id,
      'booking_id', v_part.booking_id,
      'full_name', v_part.full_name,
      'email', v_part.email,
      'phone', v_part.phone,
      'college', v_part.college,
      'current_passport', v_part.current_passport,
      'activated_at', v_part.activated_at
    ),
    'message', CASE
      WHEN v_part.current_passport IS NOT NULL THEN
        format('Spot-registered %s (%s) and linked passport %s.', v_part.full_name, v_part.registration_id, v_part.current_passport)
      ELSE
        format('Spot-registered %s (%s). Ready for passport assignment.', v_part.full_name, v_part.registration_id)
    END
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'spot_register_participant', v_result)
    ON CONFLICT (key) DO NOTHING;
  END IF;

  RETURN v_result;
END;
$$;
