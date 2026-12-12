# Production Migration & Vercel Deployment Runbook (OVERTIME 2026)

Use this guide when moving to a **fresh Supabase project** on a new account before the live event and deploying the final production build to **Vercel**.

---

## Part 1: Fresh Supabase Project Setup (New Account)

### 1. Create the New Supabase Project
1. Log in to the new Supabase account and create a new project (choose the region closest to Kochi/India, e.g. `ap-south-1` Mumbai).
2. From **Project Settings → API**, copy:
   - `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`)
   - `anon public` key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `service_role` secret key (`SUPABASE_SERVICE_ROLE_KEY`)

### 2. Run All 24 Migrations in Order
You can either use the **Supabase CLI** or the **Supabase SQL Editor**.

#### Option A — Supabase CLI (Recommended, fastest)
```powershell
npx supabase login
npx supabase link --project-ref <NEW_PROJECT_REF>
npx supabase db push
```
*(If `supabase/seed.sql` isn't auto-applied by `db push`, run `supabase/seed.sql` once in the SQL Editor.)*

#### Option B — Supabase SQL Editor (Manual)
Run the files in `supabase/migrations/` **strictly in numerical order**:
1. `0001_extensions_and_enums.sql`
2. `0002_identity_and_passports.sql`
3. `0003_workshops_and_carnival.sql`
4. `0004_corporate_sim_and_judging.sql`
5. `0005_scoring_activities_and_admin.sql`
6. `0006_rls_and_helpers.sql`
7. `0007_passport_rpcs.sql`
8. `0008_volunteer_scoring_rpcs.sql`
9. `0009_participant_portal_rpcs.sql`
10. `0010_workshop_self_qr.sql`
11. `0011_corporate_sim_rpcs.sql`
12. `0012_fix_company_memberships_rls.sql`
13. `0013_judging_and_liveboard_rpcs.sql`
14. `0014_map_activities_and_staff_rpcs.sql`
15. `0015_tie_breaking_and_rpcs.sql`
16. `0016_actor_logging_and_views.sql`
17. `0017_volunteer_approval.sql`
18. `0018_search_unassigned_default.sql`
19. `0019_corporate_ops_rpc_and_exec_rule.sql`
20. `0020_workshops_sponsor_and_swap.sql`
21. `0021_sync_judge_on_role_change.sql`
22. `0022_fix_leaderboard_order_by.sql`
23. `0023_prevent_duplicate_scoring_and_races.sql`
24. `0024_spot_registration_rpc.sql`

> **Tip:** To combine all 24 migrations into one file locally in PowerShell so you can paste once into the SQL Editor:
> ```powershell
> Get-ChildItem supabase/migrations/*.sql | Sort-Object Name | Get-Content | Set-Content docs/all_migrations_combined.sql
> ```
> *(Delete `docs/all_migrations_combined.sql` afterwards if you don't want it committed.)*

### 3. Seed Baseline Configuration
Run `supabase/seed.sql` in the SQL Editor. This inserts:
- `event_settings` (certificate workshop count, side quest points, judging weights, etc.)
- `performance_tiers` (`participation`, `second_place`, `first_place`)
- `departments` (6 departments)
- `workshops` (`WS1`, `WS2` — customize or add more later in `/admin/workshops`)
- `companies` (`COMP-1` to `COMP-5`) + `company_departments`

> **Do NOT run** `supabase/seed_150_participants.sql` or `npm run seed:dev` on the live production database unless you intentionally want dummy test accounts.

### 4. Generate Physical Passport Inventory
Insert the exact physical passport numbers printed for your event (for example, `OVT26-00001` through `OVT26-00200`):

```sql
INSERT INTO passports (passport_number, status, batch_label)
SELECT
  'OVT26-' || LPAD(n::text, 5, '0'),
  'available',
  'Batch 1'
FROM generate_series(1, 200) AS n
ON CONFLICT (passport_number) DO NOTHING;
```

### 5. Create Your First Organiser (Admin) Account
1. In **Supabase Dashboard → Authentication → Users**, click **Add user → Create new user** with your admin email and a strong password (enable **Auto Confirm User**).
2. Copy the created user's `UUID` and run this SQL in the SQL Editor:

```sql
-- Replace <ADMIN_USER_UUID>, '<ADMIN_NAME>', '<ADMIN_EMAIL>'
INSERT INTO profiles (id, full_name, email, is_active, must_change_password)
VALUES ('<ADMIN_USER_UUID>', 'Event Organiser', '<ADMIN_EMAIL>', TRUE, FALSE)
ON CONFLICT (id) DO UPDATE
SET full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    is_active = TRUE;

INSERT INTO user_roles (user_id, role, is_active)
VALUES ('<ADMIN_USER_UUID>', 'organiser', TRUE)
ON CONFLICT (user_id) DO UPDATE
SET role = 'organiser',
    is_active = TRUE;
```

3. Also ensure Supabase Auth `app_metadata.role` is set so middleware/JWT checks work cleanly:

```sql
UPDATE auth.users
SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "organiser"}'::jsonb
WHERE id = '<ADMIN_USER_UUID>';
```

### 6. Enable Realtime & Configure Auth URLs
1. In **SQL Editor**, verify `stall_live_status` is in the Realtime publication:
   ```sql
   DO $$
   BEGIN
     IF NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND tablename = 'stall_live_status'
     ) THEN
       ALTER PUBLICATION supabase_realtime ADD TABLE stall_live_status;
     END IF;
   END $$;
   ```
2. In **Authentication → URL Configuration**:
   - **Site URL**: `https://<your-vercel-domain>.vercel.app`
   - **Redirect URLs**: Add `https://<your-vercel-domain>.vercel.app/**`

---

## Part 2: Optional Fresh-Start Wipe (If Reusing an Existing DB)

If you ever need to wipe **test participants, scores, companies, and logs** on an existing database while keeping stalls, workshops, departments, and settings:

```sql
TRUNCATE TABLE
  idempotency_keys,
  auth_attempts,
  audit_logs,
  judge_evaluations,
  judge_assignments,
  company_results,
  company_score_components,
  side_quest_contributors,
  side_quest_completions,
  activity_completions,
  task_completions,
  executive_assignments,
  company_memberships,
  carnival_completions,
  workshop_attendance,
  workshop_enrollments,
  score_transactions,
  passport_assignments,
  participants,
  stall_status_history
RESTART IDENTITY CASCADE;

-- Reset all passports back to available
UPDATE passports SET status = 'available', updated_at = NOW();

-- Reset stall live statuses to closed
UPDATE stall_live_status SET status = 'closed', next_batch_at = NULL, countdown_minutes = NULL, updated_at = NOW();
```

---

## Part 3: Pre-Event & Vercel Production Config Checklist

### 1. Environment Variables (Vercel Project Settings → Environment Variables)
Set these for **Production** (and Preview if needed):

| Variable | Value / Notes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | New Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | New Supabase `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | New Supabase `service_role` key (server-only, never `NEXT_PUBLIC_`) |
| `INTERNAL_EMAIL_DOMAIN` | e.g. `internal.overtime26.local` (used for participant synthetic auth emails) |
| `ACTIVATION_MAX_ATTEMPTS` | e.g. `5` |
| `APP_ENV` | `production` |

### 2. Local Verification Before Final Push/Deploy
Update `.env.local` to point to the new Supabase DB (or test locally first), then run:
```powershell
npm run typecheck
npm test
npm run build
```

### 3. Pre-Event Live Sanity Check (After Deploying to Vercel)
1. **Admin Login**: Log in at `/login` with the Organiser account → verify `/admin/dashboard`.
2. **Import Participants**: Upload your real participant CSV in `/admin/participants` (or test **Spot Register** at `/volunteer/registration`).
3. **Configure Event Data**:
   - Verify/edit workshops & QR codes in `/admin/workshops`.
   - Verify stalls & sponsors in `/admin/stalls` and map pins in `/admin/map-editor`.
   - Set **Judge** accounts and **Volunteer** approvals in `/admin/volunteers` & `/admin/judges`.
4. **End-to-End Flow Test (with 1 test passport)**:
   - Assign a passport at `/volunteer/passport-assignment`.
   - Activate the participant account at `/activate`.
   - Scan/score at a stall, mark workshop attendance, and check `/participant/dashboard` + `/admin/leaderboards`.
   - Wipe that 1 test participant afterwards if desired, or keep an internal test account excluded via `participants.is_excluded = TRUE`.
