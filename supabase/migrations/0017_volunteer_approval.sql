-- 0017_volunteer_approval.sql
-- Support pending volunteer self-signup approval & rejection by organisers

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
  WHERE id = p_user_id;

  UPDATE volunteers
  SET assigned_station = COALESCE(p_station, assigned_station),
      is_active = p_is_active,
      updated_at = NOW()
  WHERE user_id = p_user_id;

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
