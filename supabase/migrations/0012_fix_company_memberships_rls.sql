-- 0012_fix_company_memberships_rls.sql
-- Fix self-referencing RLS infinite recursion on company_memberships using SECURITY DEFINER helper

CREATE OR REPLACE FUNCTION get_my_company_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id
  FROM company_memberships
  WHERE participant_id = get_my_participant_id()
    AND is_active = TRUE
  LIMIT 1;
$$;

DROP POLICY IF EXISTS "company_memberships_read" ON company_memberships;
CREATE POLICY "company_memberships_read" ON company_memberships
  FOR SELECT USING (
    is_organiser() OR is_volunteer() OR company_id = get_my_company_id()
  );

DROP POLICY IF EXISTS "executive_assignments_read" ON executive_assignments;
CREATE POLICY "executive_assignments_read" ON executive_assignments
  FOR SELECT USING (
    is_organiser() OR is_volunteer() OR company_id = get_my_company_id()
  );
