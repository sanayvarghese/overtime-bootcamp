-- 0013_judging_and_liveboard_rpcs.sql
-- Judge evaluation RPCs, presentation draw/timing, company score aggregation, score overrides & master liveboard

CREATE OR REPLACE FUNCTION recalculate_company_result(p_company_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base NUMERIC(5,2) := 0;
  v_raw_sq NUMERIC(5,2) := 0;
  v_cap NUMERIC(5,2) := 10;
  v_sq_bonus NUMERIC(5,2) := 0;
  v_penalty NUMERIC(5,2) := 0;
  v_final NUMERIC(5,2) := 0;
BEGIN
  SELECT COALESCE(AVG(weighted_base_score), 0)::NUMERIC(5,2)
  INTO v_base
  FROM company_evaluations
  WHERE company_id = p_company_id AND status = 'submitted';

  SELECT COALESCE((value)::TEXT::NUMERIC, 10)
  INTO v_cap
  FROM event_settings
  WHERE key = 'side_quest_company_cap';

  SELECT COALESCE(SUM(company_points_awarded), 0)::NUMERIC(5,2)
  INTO v_raw_sq
  FROM side_quest_completions
  WHERE company_id = p_company_id AND status = 'active';

  v_sq_bonus := LEAST(v_cap, v_raw_sq);

  SELECT COALESCE(penalty_points, 0)::NUMERIC(5,2)
  INTO v_penalty
  FROM presentations
  WHERE company_id = p_company_id;

  v_final := GREATEST(0, LEAST(100, v_base + v_sq_bonus - COALESCE(v_penalty, 0)));

  INSERT INTO company_results (company_id, base_score, side_quest_bonus, penalty_points, final_score, updated_at)
  VALUES (p_company_id, v_base, v_sq_bonus, COALESCE(v_penalty, 0), v_final, NOW())
  ON CONFLICT (company_id) DO UPDATE
  SET base_score = EXCLUDED.base_score,
      side_quest_bonus = EXCLUDED.side_quest_bonus,
      penalty_points = EXCLUDED.penalty_points,
      final_score = EXCLUDED.final_score,
      updated_at = NOW()
  WHERE company_results.is_finalised = FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION save_evaluation(
  p_company_id UUID,
  p_departmental NUMERIC,
  p_collaboration NUMERIC,
  p_integrated NUMERIC,
  p_presentation NUMERIC,
  p_remarks TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_judge_id UUID;
  v_assigned BOOLEAN;
  v_existing company_evaluations%ROWTYPE;
BEGIN
  SELECT id INTO v_judge_id FROM judges WHERE user_id = auth.uid() AND is_active = TRUE;
  IF v_judge_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorised: judge account required';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM judge_assignments
    WHERE judge_id = v_judge_id AND company_id = p_company_id
  ) INTO v_assigned;

  IF NOT v_assigned THEN
    RAISE EXCEPTION 'You are not assigned to evaluate this company';
  END IF;

  SELECT * INTO v_existing
  FROM company_evaluations
  WHERE company_id = p_company_id AND judge_id = v_judge_id;

  IF FOUND AND v_existing.status = 'submitted' THEN
    RAISE EXCEPTION 'Evaluation is submitted and locked. Ask an organiser to reopen it.';
  END IF;

  INSERT INTO company_evaluations (
    company_id, judge_id,
    departmental_challenges_score, collaboration_score,
    integrated_solution_score, presentation_score,
    remarks, status
  )
  VALUES (
    p_company_id, v_judge_id,
    p_departmental, p_collaboration, p_integrated, p_presentation,
    p_remarks, COALESCE(v_existing.status, 'draft')
  )
  ON CONFLICT (company_id, judge_id) DO UPDATE
  SET departmental_challenges_score = EXCLUDED.departmental_challenges_score,
      collaboration_score = EXCLUDED.collaboration_score,
      integrated_solution_score = EXCLUDED.integrated_solution_score,
      presentation_score = EXCLUDED.presentation_score,
      remarks = EXCLUDED.remarks,
      updated_at = NOW();

  RETURN jsonb_build_object('ok', TRUE, 'status', 'draft');
END;
$$;

CREATE OR REPLACE FUNCTION submit_evaluation(p_company_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_judge_id UUID;
  v_eval company_evaluations%ROWTYPE;
BEGIN
  SELECT id INTO v_judge_id FROM judges WHERE user_id = auth.uid() AND is_active = TRUE;
  IF v_judge_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorised: judge account required';
  END IF;

  SELECT * INTO v_eval
  FROM company_evaluations
  WHERE company_id = p_company_id AND judge_id = v_judge_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Save a draft evaluation before submitting';
  END IF;

  IF v_eval.departmental_challenges_score IS NULL
     OR v_eval.collaboration_score IS NULL
     OR v_eval.integrated_solution_score IS NULL
     OR v_eval.presentation_score IS NULL THEN
    RAISE EXCEPTION 'All four rubric criteria scores are required before submitting';
  END IF;

  UPDATE company_evaluations
  SET status = 'submitted', submitted_at = NOW(), updated_at = NOW()
  WHERE id = v_eval.id;

  PERFORM recalculate_company_result(p_company_id);

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(), 'judge', 'evaluation_submitted', 'company_evaluation', v_eval.id::text,
    jsonb_build_object('company_id', p_company_id, 'weighted_base_score', v_eval.weighted_base_score)
  );

  RETURN jsonb_build_object('ok', TRUE, 'status', 'submitted');
END;
$$;

CREATE OR REPLACE FUNCTION reopen_evaluation(p_evaluation_id UUID, p_reason TEXT DEFAULT 'Organiser reopened')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_eval company_evaluations%ROWTYPE;
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  SELECT * INTO v_eval FROM company_evaluations WHERE id = p_evaluation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evaluation not found';
  END IF;

  UPDATE company_evaluations
  SET status = 'reopened', reopened_by = auth.uid(), reopened_at = NOW(), updated_at = NOW()
  WHERE id = p_evaluation_id;

  PERFORM recalculate_company_result(v_eval.company_id);

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, reason)
  VALUES (auth.uid(), 'organiser', 'evaluation_reopened', 'company_evaluation', p_evaluation_id::text, p_reason);

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION draw_public_stage_company()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_chosen companies%ROWTYPE;
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  SELECT * INTO v_chosen
  FROM companies
  WHERE is_active = TRUE
  ORDER BY random()
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active companies found';
  END IF;

  UPDATE presentations SET is_public_stage = FALSE;
  INSERT INTO presentations (company_id, is_public_stage, recorded_by)
  VALUES (v_chosen.id, TRUE, auth.uid())
  ON CONFLICT (company_id) DO UPDATE
  SET is_public_stage = TRUE, updated_at = NOW();

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(), 'organiser', 'public_stage_drawn', 'company', v_chosen.id::text,
    jsonb_build_object('company_name', v_chosen.name)
  );

  RETURN jsonb_build_object('ok', TRUE, 'company_id', v_chosen.id, 'company_name', v_chosen.name);
END;
$$;

CREATE OR REPLACE FUNCTION record_presentation_penalty(
  p_company_id UUID,
  p_duration_seconds INTEGER,
  p_overrun_seconds INTEGER,
  p_penalty_points NUMERIC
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

  INSERT INTO presentations (company_id, duration_seconds, overrun_seconds, penalty_points, recorded_by)
  VALUES (p_company_id, p_duration_seconds, p_overrun_seconds, p_penalty_points, auth.uid())
  ON CONFLICT (company_id) DO UPDATE
  SET duration_seconds = EXCLUDED.duration_seconds,
      overrun_seconds = EXCLUDED.overrun_seconds,
      penalty_points = EXCLUDED.penalty_points,
      recorded_by = auth.uid(),
      updated_at = NOW();

  PERFORM recalculate_company_result(p_company_id);

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (
    auth.uid(), 'organiser', 'presentation_penalty_updated', 'company', p_company_id::text,
    jsonb_build_object('duration_seconds', p_duration_seconds, 'overrun_seconds', p_overrun_seconds, 'penalty_points', p_penalty_points)
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION override_score(
  p_transaction_id UUID,
  p_action TEXT, -- 'correct' | 'revoke'
  p_new_points INTEGER,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old score_transactions%ROWTYPE;
  v_new_id UUID;
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  IF TRIM(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'A reason is required for score overrides';
  END IF;

  SELECT * INTO v_old FROM score_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Score transaction not found';
  END IF;

  IF p_action = 'revoke' THEN
    UPDATE score_transactions SET status = 'revoked', reason = p_reason WHERE id = v_old.id;
  ELSIF p_action = 'correct' THEN
    UPDATE score_transactions SET status = 'corrected', reason = p_reason WHERE id = v_old.id;
    INSERT INTO score_transactions (
      participant_id, category, source_type, source_id, points,
      performance_tier, company_id, department_id, status, supersedes_id, reason, awarded_by
    ) VALUES (
      v_old.participant_id, v_old.category, v_old.source_type, v_old.source_id, p_new_points,
      v_old.performance_tier, v_old.company_id, v_old.department_id, 'active', v_old.id, p_reason, auth.uid()
    ) RETURNING id INTO v_new_id;
  ELSE
    RAISE EXCEPTION 'Invalid override action: %', p_action;
  END IF;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, before_state, after_state, reason)
  VALUES (
    auth.uid(), 'organiser', 'score_overridden_' || p_action, 'score_transaction', v_old.id::text,
    jsonb_build_object('points', v_old.points, 'status', v_old.status),
    jsonb_build_object('new_points', p_new_points, 'new_tx_id', v_new_id),
    p_reason
  );

  RETURN jsonb_build_object('ok', TRUE, 'new_tx_id', v_new_id);
END;
$$;

CREATE OR REPLACE FUNCTION finalise_company_results(p_finalise BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_c RECORD;
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  FOR v_c IN SELECT id FROM companies WHERE is_active = TRUE LOOP
    PERFORM recalculate_company_result(v_c.id);
  END LOOP;

  IF p_finalise THEN
    WITH ranked AS (
      SELECT company_id, RANK() OVER (ORDER BY final_score DESC)::INTEGER AS rnk
      FROM company_results
    )
    UPDATE company_results cr
    SET final_rank = r.rnk,
        is_finalised = TRUE,
        finalised_by = auth.uid(),
        finalised_at = NOW()
    FROM ranked r
    WHERE cr.company_id = r.company_id;
  ELSE
    UPDATE company_results SET is_finalised = FALSE;
  END IF;

  INSERT INTO event_settings (key, value, updated_by, updated_at)
  VALUES ('results_finalised', to_jsonb(p_finalise), auth.uid(), NOW())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = auth.uid(), updated_at = NOW();

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, after_state)
  VALUES (auth.uid(), 'organiser', CASE WHEN p_finalise THEN 'results_finalised' ELSE 'results_reopened' END, 'company_results', 'all', jsonb_build_object('finalised', p_finalise));

  RETURN jsonb_build_object('ok', TRUE, 'finalised', p_finalise);
END;
$$;

CREATE OR REPLACE FUNCTION get_master_individual_leaderboard(p_category TEXT DEFAULT NULL)
RETURNS TABLE (
  rank INTEGER,
  participant_id UUID,
  full_name TEXT,
  registration_id TEXT,
  current_passport TEXT,
  company_name TEXT,
  department_name TEXT,
  total_points INTEGER,
  activities_count INTEGER
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (is_organiser() OR is_volunteer()) THEN
    RAISE EXCEPTION 'Unauthorised: staff access required';
  END IF;

  RETURN QUERY
  WITH scores AS (
    SELECT
      p.id AS pid,
      COALESCE(SUM(st.points), 0)::INTEGER AS pts,
      COUNT(st.id)::INTEGER AS act_cnt
    FROM participants p
    LEFT JOIN score_transactions st
      ON st.participant_id = p.id
      AND st.status = 'active'
      AND (p_category IS NULL OR p_category = 'all' OR st.category = p_category)
    WHERE p.is_excluded = FALSE
    GROUP BY p.id
  )
  SELECT
    RANK() OVER (ORDER BY s.pts DESC)::INTEGER AS rank,
    p.id AS participant_id,
    p.full_name,
    p.registration_id,
    p.current_passport,
    c.name AS company_name,
    d.name AS department_name,
    s.pts AS total_points,
    s.act_cnt AS activities_count
  FROM scores s
  JOIN participants p ON p.id = s.pid
  LEFT JOIN company_memberships cm ON cm.participant_id = p.id AND cm.is_active = TRUE
  LEFT JOIN companies c ON c.id = cm.company_id
  LEFT JOIN departments d ON d.id = cm.department_id
  ORDER BY s.pts DESC, p.full_name ASC;
END;
$$;

CREATE OR REPLACE FUNCTION get_master_company_leaderboard()
RETURNS TABLE (
  rank INTEGER,
  company_id UUID,
  company_name TEXT,
  is_public_stage BOOLEAN,
  base_score NUMERIC,
  side_quest_bonus NUMERIC,
  penalty_points NUMERIC,
  final_score NUMERIC,
  submitted_evaluations INTEGER,
  is_finalised BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (is_organiser() OR is_volunteer()) THEN
    RAISE EXCEPTION 'Unauthorised: staff access required';
  END IF;

  RETURN QUERY
  WITH live_calc AS (
    SELECT
      c.id AS cid,
      c.name AS cname,
      COALESCE(pr.is_public_stage, FALSE) AS pub_stage,
      COALESCE(cr.base_score, (
        SELECT COALESCE(AVG(ce.weighted_base_score), 0)::NUMERIC(5,2)
        FROM company_evaluations ce
        WHERE ce.company_id = c.id AND ce.status = 'submitted'
      )) AS b_score,
      COALESCE(cr.side_quest_bonus, LEAST(10, (
        SELECT COALESCE(SUM(sqc.company_points_awarded), 0)::NUMERIC(5,2)
        FROM side_quest_completions sqc
        WHERE sqc.company_id = c.id AND sqc.status = 'active'
      ))) AS sq_bonus,
      COALESCE(cr.penalty_points, COALESCE(pr.penalty_points, 0)) AS pen,
      (SELECT COUNT(*)::INTEGER FROM company_evaluations ce WHERE ce.company_id = c.id AND ce.status = 'submitted') AS eval_cnt,
      COALESCE(cr.is_finalised, FALSE) AS finalised,
      cr.final_score AS stored_final
    FROM companies c
    LEFT JOIN company_results cr ON cr.company_id = c.id
    LEFT JOIN presentations pr ON pr.company_id = c.id
    WHERE c.is_active = TRUE
  )
  SELECT
    RANK() OVER (ORDER BY COALESCE(lc.stored_final, GREATEST(0, LEAST(100, lc.b_score + lc.sq_bonus - lc.pen))) DESC)::INTEGER AS rank,
    lc.cid,
    lc.cname,
    lc.pub_stage,
    lc.b_score,
    lc.sq_bonus,
    lc.pen,
    COALESCE(lc.stored_final, GREATEST(0, LEAST(100, lc.b_score + lc.sq_bonus - lc.pen))) AS final_score,
    lc.eval_cnt,
    lc.finalised
  FROM live_calc lc
  ORDER BY final_score DESC, lc.cname ASC;
END;
$$;

CREATE OR REPLACE FUNCTION get_certificate_eligibility_list()
RETURNS TABLE (
  participant_id UUID,
  full_name TEXT,
  registration_id TEXT,
  current_passport TEXT,
  college TEXT,
  verified_workshops INTEGER,
  pending_workshops INTEGER,
  required_workshops INTEGER,
  eligibility_status TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req INTEGER := 2;
BEGIN
  IF NOT is_organiser() THEN
    RAISE EXCEPTION 'Unauthorised: organiser access required';
  END IF;

  SELECT COALESCE((value)::TEXT::INTEGER, 2) INTO v_req
  FROM event_settings WHERE key = 'cert_required_workshops';

  RETURN QUERY
  SELECT
    p.id,
    p.full_name,
    p.registration_id,
    p.current_passport,
    p.college,
    COUNT(wa.id) FILTER (WHERE wa.status = 'active' AND wa.verification = 'verified')::INTEGER AS verified_ws,
    COUNT(wa.id) FILTER (WHERE wa.status = 'active' AND wa.verification = 'pending')::INTEGER AS pending_ws,
    v_req AS required_ws,
    CASE
      WHEN COUNT(wa.id) FILTER (WHERE wa.status = 'active' AND wa.verification = 'verified') >= v_req THEN 'eligible'
      WHEN COUNT(wa.id) FILTER (WHERE wa.status = 'active') >= v_req THEN 'pending_verification'
      ELSE 'not_yet_eligible'
    END AS eligibility_status
  FROM participants p
  LEFT JOIN workshop_attendance wa ON wa.participant_id = p.id
  WHERE p.is_excluded = FALSE
  GROUP BY p.id
  ORDER BY p.full_name ASC;
END;
$$;
