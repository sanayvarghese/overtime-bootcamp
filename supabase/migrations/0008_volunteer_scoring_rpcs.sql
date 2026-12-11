-- 0008_volunteer_scoring_rpcs.sql
-- Transactional RPCs for workshop attendance, carnival scoring, stall live status, and initial 13 stalls

CREATE OR REPLACE FUNCTION record_workshop_attendance(
  p_workshop_id UUID,
  p_participant_id UUID,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ws workshops%ROWTYPE;
  v_part participants%ROWTYPE;
  v_existing UUID;
  v_att_id UUID;
  v_cached JSONB;
  v_result JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('workshop')) THEN
    RAISE EXCEPTION 'Unauthorised: workshop permission required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT response INTO v_cached FROM idempotency_keys WHERE key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_cached;
    END IF;
  END IF;

  SELECT * INTO v_ws FROM workshops WHERE id = p_workshop_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workshop not found or inactive';
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = p_participant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  SELECT id INTO v_existing
  FROM workshop_attendance
  WHERE workshop_id = p_workshop_id
    AND participant_id = p_participant_id
    AND status = 'active';

  IF FOUND THEN
    v_result := jsonb_build_object(
      'ok', FALSE,
      'duplicate', TRUE,
      'message', format('%s is already marked present for %s.', v_part.full_name, v_ws.title)
    );
    RETURN v_result;
  END IF;

  INSERT INTO workshop_attendance (workshop_id, participant_id, verification, status, recorded_by)
  VALUES (p_workshop_id, p_participant_id, 'verified', 'active', auth.uid())
  RETURNING id INTO v_att_id;

  INSERT INTO score_transactions (
    participant_id, category, source_type, source_id, points, status, awarded_by
  ) VALUES (
    p_participant_id, 'workshop', 'workshop_attendance', v_att_id, v_ws.points, 'active', auth.uid()
  );

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'workshop_attendance_recorded',
    'workshop_attendance',
    v_att_id::text,
    jsonb_build_object('workshop_id', p_workshop_id, 'participant_id', p_participant_id, 'points', v_ws.points)
  );

  v_result := jsonb_build_object(
    'ok', TRUE,
    'duplicate', FALSE,
    'attendance_id', v_att_id,
    'points', v_ws.points,
    'message', format('Recorded attendance for %s (+%s pts).', v_part.full_name, v_ws.points)
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'record_workshop_attendance', v_result);
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION record_carnival_result(
  p_stall_id UUID,
  p_participant_id UUID,
  p_tier_code TEXT,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stall stalls%ROWTYPE;
  v_part participants%ROWTYPE;
  v_tier performance_tiers%ROWTYPE;
  v_points INTEGER;
  v_existing UUID;
  v_comp_id UUID;
  v_cached JSONB;
  v_result JSONB;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('stall')) THEN
    RAISE EXCEPTION 'Unauthorised: stall permission required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT response INTO v_cached FROM idempotency_keys WHERE key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_cached;
    END IF;
  END IF;

  SELECT * INTO v_stall FROM stalls WHERE id = p_stall_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stall not found or inactive';
  END IF;

  SELECT * INTO v_part FROM participants WHERE id = p_participant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participant not found';
  END IF;

  SELECT * INTO v_tier FROM performance_tiers WHERE code = p_tier_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid performance tier: %', p_tier_code;
  END IF;

  IF NOT v_stall.is_repeatable THEN
    SELECT id INTO v_existing
    FROM carnival_completions
    WHERE stall_id = p_stall_id
      AND participant_id = p_participant_id
      AND status = 'active';

    IF FOUND THEN
      v_result := jsonb_build_object(
        'ok', FALSE,
        'duplicate', TRUE,
        'message', format('%s has already been scored at Stall #%s (%s).', v_part.full_name, v_stall.stall_number, v_stall.role_title)
      );
      RETURN v_result;
    END IF;
  END IF;

  v_points := COALESCE(
    (v_stall.tier_points_override ->> p_tier_code)::INTEGER,
    v_tier.default_points
  );

  INSERT INTO carnival_completions (stall_id, participant_id, tier_id, points_awarded, status, recorded_by)
  VALUES (p_stall_id, p_participant_id, v_tier.id, v_points, 'active', auth.uid())
  RETURNING id INTO v_comp_id;

  INSERT INTO score_transactions (
    participant_id, category, source_type, source_id, points, performance_tier, status, awarded_by
  ) VALUES (
    p_participant_id, 'carnival', 'carnival_completion', v_comp_id, v_points, v_tier.label, 'active', auth.uid()
  );

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(),
    get_my_role()::text,
    'carnival_result_recorded',
    'carnival_completion',
    v_comp_id::text,
    jsonb_build_object('stall_id', p_stall_id, 'participant_id', p_participant_id, 'tier', v_tier.code, 'points', v_points)
  );

  v_result := jsonb_build_object(
    'ok', TRUE,
    'duplicate', FALSE,
    'completion_id', v_comp_id,
    'points', v_points,
    'tier', v_tier.label,
    'message', format('Awarded %s (%s, +%s pts) to %s.', v_stall.role_title, v_tier.label, v_points, v_part.full_name)
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO idempotency_keys (key, actor_user_id, action_type, response)
    VALUES (p_idempotency_key, auth.uid(), 'record_carnival_result', v_result);
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION set_stall_status(
  p_stall_id UUID,
  p_status stall_status,
  p_countdown_minutes INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next_batch TIMESTAMPTZ := NULL;
BEGIN
  IF NOT (is_organiser() OR has_volunteer_permission('stall')) THEN
    RAISE EXCEPTION 'Unauthorised: stall permission required';
  END IF;

  IF p_countdown_minutes IS NOT NULL AND p_countdown_minutes > 0 THEN
    v_next_batch := NOW() + (p_countdown_minutes || ' minutes')::INTERVAL;
  END IF;

  INSERT INTO stall_live_status (stall_id, status, next_batch_at, countdown_minutes, updated_by, updated_at)
  VALUES (p_stall_id, p_status, v_next_batch, p_countdown_minutes, auth.uid(), NOW())
  ON CONFLICT (stall_id) DO UPDATE
  SET status = EXCLUDED.status,
      next_batch_at = EXCLUDED.next_batch_at,
      countdown_minutes = EXCLUDED.countdown_minutes,
      updated_by = auth.uid(),
      updated_at = NOW();

  INSERT INTO stall_status_history (stall_id, status, next_batch_at, changed_by)
  VALUES (p_stall_id, p_status, v_next_batch, auth.uid());

  RETURN jsonb_build_object(
    'ok', TRUE,
    'stall_id', p_stall_id,
    'status', p_status::text,
    'next_batch_at', v_next_batch
  );
END;
$$;

-- Seed the 13 proposed AI Career Carnival stalls from prop.pdf
INSERT INTO stalls (stall_number, role_title, description, challenge_overview, prerequisites, session_timing, batch_duration_minutes) VALUES
  (1, 'Prompt Engineer', 'Craft and refine prompts for reliable LLM outputs.', 'Improve a weak prompt to produce a more accurate and useful result.', 'Mobile only', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (2, 'Generative AI Creator', 'Design visual assets using generative AI workflows.', 'Generate a poster or visual based on a random theme and constraints.', 'Mobile or Laptop', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (3, 'AI Agent Engineer', 'Build and orchestrate multi-step autonomous agent workflows.', 'Complete a simulated multi-step task using a prepared agent workflow.', 'Laptop provided at stall', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (4, 'Recommendation Engineer', 'Design ranking and personalization logic.', 'Build a recommendation for a user based on preferences and constraints.', 'Mobile / Paper', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (5, 'AI Evaluator', 'Assess model outputs for accuracy and hallucinations.', 'Identify errors, hallucinations, or weaknesses in AI-generated responses.', 'Mobile / Paper', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (6, 'AI Red Teamer', 'Probe AI systems for safety and prompt injection vulnerabilities.', 'Identify vulnerabilities in a controlled, pre-prepared AI interaction.', 'Laptop provided at stall', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (7, 'Knowledge Engineer', 'Structure domain knowledge for reasoning systems.', 'Solve a mystery or decision-making problem using a structured knowledge base.', 'Paper / Mobile', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (8, 'Machine Learning Engineer', 'Train and tune predictive ML models.', 'Train or configure a simple classifier using a beginner-friendly simulator.', 'Laptop provided at stall', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (9, 'Computer Vision Engineer', 'Analyze visual inputs and object detection pipelines.', 'Identify objects or detect errors in a prepared image-recognition task.', 'Mobile / Laptop', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (10, 'AI Robotics Engineer', 'Control physical or simulated robotic navigation.', 'Navigate a robot through a maze using commands or a physical robot setup.', 'Hardware at stall', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (11, 'Game AI Designer', 'Design decision-making heuristics for game agents.', 'Develop or select a strategy to beat a simple game-playing bot.', 'Laptop provided at stall', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (12, 'Forward Deployed Engineer', 'Translate client requirements into practical AI solutions.', 'Understand a client problem and propose a practical AI-based solution.', 'Paper / Mobile', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25),
  (13, 'Human-AI Judge', 'Compare human and AI outputs critically.', 'Examine sample responses and determine which are human or AI-generated.', 'Mobile / Paper', 'Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM', 25)
ON CONFLICT (stall_number) DO NOTHING;

INSERT INTO stall_live_status (stall_id, status)
SELECT id, 'closed' FROM stalls
ON CONFLICT (stall_id) DO NOTHING;

-- Enable Realtime on stall_live_status
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'stall_live_status'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE stall_live_status;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
