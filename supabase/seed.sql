-- supabase/seed.sql
-- Minimal baseline configuration for OVERTIME 2026

INSERT INTO event_settings (key, value) VALUES
  ('cert_required_workshops', '2'::jsonb),
  ('side_quest_points', '{"easy": 5, "medium": 10, "hard": 20}'::jsonb),
  ('side_quest_company_cap', '10'::jsonb),
  ('criteria_weights', '{"departmental": 35, "collaboration": 20, "integrated": 25, "presentation": 10}'::jsonb),
  ('judge_aggregation', '"mean"'::jsonb),
  ('sim_current_phase', '"Company Formation & Executive Selection"'::jsonb),
  ('problem_statement_url', '""'::jsonb),
  ('results_finalised', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO performance_tiers (code, label, default_points, sort_order) VALUES
  ('participation', 'Participation', 10, 1),
  ('second_place', '2nd Place', 20, 2),
  ('first_place', '1st Place', 30, 3)
ON CONFLICT (code) DO NOTHING;

INSERT INTO departments (code, name, description, deliverables_summary, sort_order) VALUES
  ('CIR', 'Client Intelligence & Research', 'Understand the problem, identify target users, collect requirements, and identify constraints.', 'Target-user profile, problem analysis, user requirements, constraints.', 1),
  ('PED', 'Product & Experience Design', 'Develop the product concept, user journey, features, and interface design.', 'Feature list, user journey, wireframe, product priorities.', 2),
  ('AED', 'AI Engineering & Development', 'Decide the AI approach, design the system architecture, and develop the proposed solution or prototype.', 'AI approach, model selection, system workflow, prototype.', 3),
  ('AES', 'AI Evaluation & Safety', 'Test the proposed solution, identify errors, assess risks, and recommend improvements.', 'Test cases, error identification, risk assessment, recommendations.', 4),
  ('DI', 'Deployment & Infrastructure', 'Plan the technical deployment, infrastructure, scalability, security, and maintenance.', 'Deployment architecture, infrastructure, scalability, security.', 5),
  ('BSF', 'Business Strategy & Finance', 'Develop the business model, estimate costs, assess financial feasibility, and plan sustainability.', 'Cost estimation, budget allocation, revenue/sustainability model.', 6)
ON CONFLICT (code) DO NOTHING;

INSERT INTO workshops (code, title, description, resource_person, venue, points) VALUES
  ('WS1', 'Introductory AI Workshop 1', 'Foundational hands-on AI session.', 'TBD', 'Main Auditorium', 15),
  ('WS2', 'Introductory AI Workshop 2', 'Applied AI tools & workflows session.', 'TBD', 'Seminar Hall A', 15)
ON CONFLICT (code) DO NOTHING;

INSERT INTO companies (code, name, description) VALUES
  ('COMP-1', 'Apex AI Labs', 'Simulated AI Company 1 (House 1)'),
  ('COMP-2', 'NovaMind Systems', 'Simulated AI Company 2 (House 2)'),
  ('COMP-3', 'Vanguard Neural', 'Simulated AI Company 3 (House 3)'),
  ('COMP-4', 'Kinetix Intelligence', 'Simulated AI Company 4 (House 4)'),
  ('COMP-5', 'Synthetix Core', 'Simulated AI Company 5 (House 5)')
ON CONFLICT (code) DO NOTHING;

-- Link all 6 departments to all 5 companies
INSERT INTO company_departments (company_id, department_id)
SELECT c.id, d.id FROM companies c CROSS JOIN departments d
ON CONFLICT (company_id, department_id) DO NOTHING;
