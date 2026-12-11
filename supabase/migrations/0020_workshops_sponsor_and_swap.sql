-- 0020_workshops_sponsor_and_swap.sql
-- Add sponsor fields to workshops + atomic swap_members() RPC for balanced department swaps

ALTER TABLE workshops
  ADD COLUMN IF NOT EXISTS sponsor_name TEXT,
  ADD COLUMN IF NOT EXISTS sponsor_logo_url TEXT;

CREATE OR REPLACE FUNCTION swap_members(
  p_participant_a UUID,
  p_participant_b UUID,
  p_reason TEXT DEFAULT 'Department swap'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_a company_memberships%ROWTYPE;
  v_b company_memberships%ROWTYPE;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('corporate')) THEN
    RAISE EXCEPTION 'Unauthorised: corporate permission required';
  END IF;

  IF p_participant_a = p_participant_b THEN
    RETURN jsonb_build_object('ok', TRUE);
  END IF;

  SELECT * INTO v_a
  FROM company_memberships
  WHERE participant_id = p_participant_a AND is_active = TRUE
  FOR UPDATE;

  SELECT * INTO v_b
  FROM company_memberships
  WHERE participant_id = p_participant_b AND is_active = TRUE
  FOR UPDATE;

  IF v_a.id IS NULL OR v_b.id IS NULL THEN
    RAISE EXCEPTION 'Both participants must have active company memberships to swap';
  END IF;

  UPDATE company_memberships SET is_active = FALSE WHERE id IN (v_a.id, v_b.id);

  IF v_a.company_id <> v_b.company_id THEN
    DELETE FROM executive_assignments
    WHERE (participant_id = p_participant_a AND company_id = v_a.company_id)
       OR (participant_id = p_participant_b AND company_id = v_b.company_id);
  END IF;

  INSERT INTO company_memberships (participant_id, company_id, department_id, is_active, assigned_by)
  VALUES
    (p_participant_a, v_b.company_id, v_b.department_id, TRUE, auth.uid()),
    (p_participant_b, v_a.company_id, v_a.department_id, TRUE, auth.uid());

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state, reason)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'members_swapped',
    'company_membership',
    p_participant_a::text || '<->' || p_participant_b::text,
    jsonb_build_object('participant_a', p_participant_a, 'participant_b', p_participant_b),
    p_reason
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;
