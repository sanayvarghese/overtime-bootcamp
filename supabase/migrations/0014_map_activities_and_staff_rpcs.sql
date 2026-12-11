-- 0014_map_activities_and_staff_rpcs.sql
-- Map locations, event activities, schedule items, activity scoring RPC & volunteer role/permission management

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
      revoked_at = CASE WHEN p_is_active THEN NULL ELSE NOW() END,
      revoked_by = CASE WHEN p_is_active THEN NULL ELSE auth.uid() END,
      updated_at = NOW()
  WHERE user_id = p_user_id;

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

-- Seed placeholder map locations for stalls (if none exist yet)
INSERT INTO map_locations (label, location_type, stall_id, x_percent, y_percent)
SELECT
  'Stall #' || s.stall_number || ': ' || s.role_title,
  'stall',
  s.id,
  15 + ((s.stall_number - 1) % 5) * 17,
  20 + ((s.stall_number - 1) / 5) * 28
FROM stalls s
WHERE NOT EXISTS (SELECT 1 FROM map_locations ml WHERE ml.stall_id = s.id);

INSERT INTO map_locations (label, location_type, x_percent, y_percent)
SELECT 'Registration & Help Desk', 'help_desk', 12, 85
WHERE NOT EXISTS (SELECT 1 FROM map_locations WHERE location_type = 'help_desk');

-- Seed baseline activities (Treasure Hunt, Talent Show, Campfire)
INSERT INTO event_activities (title, description, category, scope, default_points)
SELECT 'AI Treasure Hunt', 'Sunday morning clue-solving and team problem solving.', 'treasure_hunt', 'team', 20
WHERE NOT EXISTS (SELECT 1 FROM event_activities WHERE category = 'treasure_hunt');

INSERT INTO event_activities (title, description, category, scope, default_points)
SELECT 'Saturday Talent Show', 'Individual or group performances during campfire.', 'talent_show', 'individual', 15
WHERE NOT EXISTS (SELECT 1 FROM event_activities WHERE category = 'talent_show');

INSERT INTO event_activities (title, description, category, scope, default_points)
SELECT 'Campfire & Networking', 'Interactive campfire session and icebreakers.', 'campfire', 'individual', 10
WHERE NOT EXISTS (SELECT 1 FROM event_activities WHERE category = 'campfire');

-- Seed baseline 3-day schedule (2 workshops confirmed)
INSERT INTO schedule_items (day_label, time_range, title, details, sort_order)
SELECT v.day_label, v.time_range, v.title, v.details, v.sort_order
FROM (VALUES
  ('Friday', '4:45 PM – 5:30 PM', 'Participant Registration & Passports', 'Passport distribution, welcome kits, and resting chamber allocation.', 1),
  ('Friday', '5:30 PM – 6:00 PM', 'Welcome & Inauguration', 'Introduction to Articon and OVERTIME 2026.', 2),
  ('Friday', '8:00 PM – 9:00 PM', 'Campfire & Networking', 'Informal networking session and interactive activities.', 3),
  ('Friday', '9:00 PM – 10:15 PM', 'Introductory AI Workshops (1 & 2)', 'Two confirmed hands-on AI workshops.', 4),
  ('Saturday', '9:00 AM – 1:00 PM', 'AI Career Carnival', 'Explore 13 interactive AI career stalls and earn passport stamps.', 5),
  ('Saturday', '4:00 PM – 7:00 PM', 'AI Corporate Simulation', '5 companies x 6 departments solving the central problem statement.', 6),
  ('Saturday', '8:00 PM – 9:30 PM', 'Campfire & Talent Show', 'Performances and informal team interaction.', 7),
  ('Sunday', '7:00 AM – 8:30 AM', 'AI Treasure Hunt', 'Team-based AI clues and logical reasoning across campus.', 8),
  ('Sunday', '9:30 AM – 11:00 AM', 'Final AI Career Carnival Session', 'Complete remaining stalls and passport verification.', 9),
  ('Sunday', '11:00 AM – 12:30 PM', 'Closing Ceremony & Prize Distribution', 'Announcement of results and certificate distribution.', 10)
) AS v(day_label, time_range, title, details, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM schedule_items);
