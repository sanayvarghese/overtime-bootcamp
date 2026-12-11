-- 0018_search_unassigned_default.sql
-- Return up to 200 participants in a single call for instant client-side filtering (0 extra DB queries per keystroke)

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
    ORDER BY (p.current_passport IS NOT NULL) ASC, p.full_name ASC
    LIMIT 200;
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
  LIMIT 50;
END;
$$;
