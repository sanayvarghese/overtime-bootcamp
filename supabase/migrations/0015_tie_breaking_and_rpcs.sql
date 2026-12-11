-- 0015_tie_breaking_and_rpcs.sql
-- Standard competition ranking (1,2,2,4) + deterministic prize_order + company 2-decimal tie detection & resolution

DROP FUNCTION IF EXISTS get_master_individual_leaderboard(TEXT);

CREATE OR REPLACE FUNCTION get_master_individual_leaderboard(p_category TEXT DEFAULT NULL)
RETURNS TABLE (
  rank INTEGER,
  prize_order INTEGER,
  is_tied BOOLEAN,
  participant_id UUID,
  full_name TEXT,
  registration_id TEXT,
  current_passport TEXT,
  company_name TEXT,
  department_name TEXT,
  total_points INTEGER,
  first_place_count INTEGER,
  corporate_points INTEGER,
  distinct_activities INTEGER,
  last_score_at TIMESTAMPTZ,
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
      COUNT(st.id)::INTEGER AS act_cnt,
      COUNT(st.id) FILTER (
        WHERE st.category = 'carnival' AND LOWER(COALESCE(st.performance_tier, '')) LIKE '%1st%'
      )::INTEGER AS firsts,
      COALESCE(SUM(st.points) FILTER (
        WHERE st.category IN ('departmental', 'side_quest')
      ), 0)::INTEGER AS corp_pts,
      COUNT(DISTINCT COALESCE(st.source_id::text, st.category || ':' || st.id::text))::INTEGER AS dist_act,
      MAX(st.awarded_at) AS latest_at
    FROM participants p
    LEFT JOIN score_transactions st
      ON st.participant_id = p.id
      AND st.status = 'active'
      AND (p_category IS NULL OR p_category = 'all' OR st.category = p_category)
    WHERE p.is_excluded = FALSE
    GROUP BY p.id
  ),
  ranked AS (
    SELECT
      RANK() OVER (ORDER BY s.pts DESC)::INTEGER AS rnk,
      ROW_NUMBER() OVER (
        ORDER BY
          s.pts DESC,
          s.firsts DESC,
          s.corp_pts DESC,
          s.dist_act DESC,
          s.latest_at ASC NULLS LAST,
          p.full_name ASC
      )::INTEGER AS p_order,
      COUNT(*) OVER (PARTITION BY s.pts)::INTEGER > 1 AS tied,
      p.id AS participant_id,
      p.full_name,
      p.registration_id,
      p.current_passport,
      c.name AS company_name,
      d.name AS department_name,
      s.pts AS total_points,
      s.firsts AS first_place_count,
      s.corp_pts AS corporate_points,
      s.dist_act AS distinct_activities,
      s.latest_at AS last_score_at,
      s.act_cnt AS activities_count
    FROM scores s
    JOIN participants p ON p.id = s.pid
    LEFT JOIN company_memberships cm ON cm.participant_id = p.id AND cm.is_active = TRUE
    LEFT JOIN companies c ON c.id = cm.company_id
    LEFT JOIN departments d ON d.id = cm.department_id
  )
  SELECT * FROM ranked
  ORDER BY prize_order ASC;
END;
$$;

DROP FUNCTION IF EXISTS get_master_company_leaderboard();

CREATE OR REPLACE FUNCTION get_master_company_leaderboard()
RETURNS TABLE (
  rank INTEGER,
  is_tied BOOLEAN,
  company_id UUID,
  company_name TEXT,
  is_public_stage BOOLEAN,
  base_score NUMERIC,
  side_quest_bonus NUMERIC,
  penalty_points NUMERIC,
  final_score NUMERIC,
  avg_integrated NUMERIC,
  avg_departmental NUMERIC,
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
      (SELECT COALESCE(AVG(ce.integrated_solution_score), 0)::NUMERIC(5,2)
       FROM company_evaluations ce WHERE ce.company_id = c.id AND ce.status = 'submitted') AS avg_int,
      (SELECT COALESCE(AVG(ce.departmental_challenges_score), 0)::NUMERIC(5,2)
       FROM company_evaluations ce WHERE ce.company_id = c.id AND ce.status = 'submitted') AS avg_dept,
      (SELECT COUNT(*)::INTEGER FROM company_evaluations ce WHERE ce.company_id = c.id AND ce.status = 'submitted') AS eval_cnt,
      COALESCE(cr.is_finalised, FALSE) AS finalised,
      cr.final_score AS stored_final,
      cr.final_rank AS stored_rank
    FROM companies c
    LEFT JOIN company_results cr ON cr.company_id = c.id
    LEFT JOIN presentations pr ON pr.company_id = c.id
    WHERE c.is_active = TRUE
  ),
  computed AS (
    SELECT
      lc.*,
      ROUND(COALESCE(lc.stored_final, GREATEST(0, LEAST(100, lc.b_score + lc.sq_bonus - lc.pen))), 2) AS disp_final
    FROM live_calc lc
  )
  SELECT
    COALESCE(
      CASE WHEN c.finalised THEN c.stored_rank ELSE NULL END,
      RANK() OVER (ORDER BY c.disp_final DESC)::INTEGER
    ) AS rank,
    COUNT(*) OVER (PARTITION BY c.disp_final)::INTEGER > 1 AS is_tied,
    c.cid,
    c.cname,
    c.pub_stage,
    c.b_score,
    c.sq_bonus,
    c.pen,
    c.disp_final,
    c.avg_int,
    c.avg_dept,
    c.eval_cnt,
    c.finalised
  FROM computed c
  ORDER BY rank ASC, c.avg_int DESC, c.avg_dept DESC, c.pen ASC, c.cname ASC;
END;
$$;

CREATE OR REPLACE FUNCTION resolve_company_tie(
  p_winner_company_id UUID,
  p_reason TEXT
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

  IF TRIM(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'A deciding reason is required and will be audited';
  END IF;

  -- Ensure company_results rows exist
  PERFORM recalculate_company_result(id) FROM companies WHERE is_active = TRUE;

  WITH ordered AS (
    SELECT
      company_id,
      ROW_NUMBER() OVER (
        ORDER BY
          CASE WHEN company_id = p_winner_company_id THEN 0 ELSE 1 END,
          ROUND(final_score, 2) DESC
      )::INTEGER AS rnk
    FROM company_results
  )
  UPDATE company_results cr
  SET final_rank = o.rnk,
      is_finalised = TRUE,
      finalised_by = auth.uid(),
      finalised_at = NOW()
  FROM ordered o
  WHERE cr.company_id = o.company_id;

  INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, reason)
  VALUES (auth.uid(), 'organiser', 'company_tie_resolved', 'company', p_winner_company_id::text, p_reason);

  RETURN jsonb_build_object('ok', TRUE);
END;
$$;
