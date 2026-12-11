-- 0021_sync_judge_on_role_change.sql
-- Ensure promoting a staff/volunteer account to 'judge' creates/activates their row in judges

CREATE OR REPLACE FUNCTION update_volunteer_permissions(
  p_user_id UUID,
  p_role app_role,
  p_permissions volunteer_permission_type[],
  p_station TEXT DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  v_email TEXT;
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  IF p_user_id = auth.uid() AND (p_role <> 'organiser' OR p_is_active = FALSE) THEN
    RAISE EXCEPTION 'You cannot demote or deactivate your own organiser account';
  END IF;

  UPDATE user_roles
  SET role = p_role,
      is_active = p_is_active,
      granted_by = CASE WHEN p_is_active THEN COALESCE(granted_by, auth.uid()) ELSE granted_by END,
      revoked_at = CASE WHEN p_is_active THEN NULL ELSE NOW() END,
      revoked_by = CASE WHEN p_is_active THEN NULL ELSE auth.uid() END,
      updated_at = NOW()
  WHERE user_id = p_user_id;

  UPDATE profiles
  SET is_active = p_is_active,
      updated_at = NOW()
  WHERE id = p_user_id
  RETURNING full_name, email INTO v_name, v_email;

  UPDATE volunteers
  SET assigned_station = COALESCE(p_station, assigned_station),
      is_active = (p_is_active AND p_role = 'volunteer'),
      updated_at = NOW()
  WHERE user_id = p_user_id;

  IF p_role = 'judge' THEN
    INSERT INTO judges (user_id, full_name, email, is_active)
    VALUES (p_user_id, COALESCE(v_name, 'Judge'), COALESCE(v_email, ''), p_is_active)
    ON CONFLICT (user_id) DO UPDATE
    SET full_name = COALESCE(EXCLUDED.full_name, judges.full_name),
        email = COALESCE(NULLIF(EXCLUDED.email, ''), judges.email),
        is_active = EXCLUDED.is_active,
        updated_at = NOW();
  ELSE
    UPDATE judges
    SET is_active = FALSE, updated_at = NOW()
    WHERE user_id = p_user_id;
  END IF;

  DELETE FROM volunteer_permissions WHERE user_id = p_user_id;

  IF p_role = 'volunteer' AND p_permissions IS NOT NULL THEN
    INSERT INTO volunteer_permissions (user_id, permission, granted_by)
    SELECT p_user_id, unnest(p_permissions), auth.uid()
    ON CONFLICT (user_id, permission) DO NOTHING;
  END IF;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(), 'organiser', 'staff_permissions_updated', 'user', p_user_id::text,
    jsonb_build_object('role', p_role::text, 'permissions', p_permissions, 'is_active', p_is_active, 'station', p_station)
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

-- Backfill any existing users with role = 'judge' that are missing from judges
INSERT INTO judges (user_id, full_name, email, is_active)
SELECT
  ur.user_id,
  COALESCE(pr.full_name, v.full_name, 'Judge'),
  COALESCE(pr.email, v.email, ''),
  ur.is_active
FROM user_roles ur
LEFT JOIN profiles pr ON pr.id = ur.user_id
LEFT JOIN volunteers v ON v.user_id = ur.user_id
WHERE ur.role = 'judge'
ON CONFLICT (user_id) DO UPDATE
SET is_active = EXCLUDED.is_active,
    updated_at = NOW();
