# OVERTIME 2026 — Operations, Deployment & Backup Guide

## 1. Environment & Deployment (Vercel + Supabase)
1. Create a production Supabase project (keep separate from dev).
2. Run all SQL migrations in `supabase/migrations/` in numeric order (`0001` through `0015`) plus `supabase/seed.sql` in the Supabase SQL Editor.
3. Set environment variables in Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never `NEXT_PUBLIC_`)
   - `INTERNAL_EMAIL_DOMAIN=internal.overtime26.local`
   - `ACTIVATION_MAX_ATTEMPTS=5`
   - `APP_ENV=production`
4. Deploy with `npm run build`.

## 2. Passport Print Generation
Run `npm run generate:passports` to generate `out/passports-print.html` with 170 sequential QR cards (`OVT26-00001`..`OVT26-00170`). Open in Chrome and Print / Save as PDF. Ensure the same range exists in `/admin/passports`.

## 3. Organiser Quick Guide
- **Staff & Permissions**: `/admin/volunteers` — assign volunteer permissions (`registration`, `stall`, `workshop`, `corporate`, `activity`) or change roles.
- **Carnival Stalls**: `/admin/stalls` — add or edit stalls, sponsor branding, timings, and prerequisites.
- **Campus Map**: `/admin/map-editor` — tap-to-place pins on the campus map.
- **Corporate Simulation**: `/admin/team-randomizer` to generate & confirm teams; `/admin/companies` to set the Problem Statement link, each company's Shared Google Drive link, simulation phase, and executive roles.
- **Judging & Ties**: `/admin/judges` to assign companies and draw the public-stage company; `/admin/leaderboards` to view live ranks, resolve any 1st-place ties with an audited reason, finalise results, and export CSVs.

## 4. Volunteer Quick Guide
- **Registration Desk**: `/volunteer/registration` & `/volunteer/passport-assignment` — search participant, scan physical passport QR, confirm assignment.
- **Lost/Damaged Passport**: `/volunteer/passport-replacement` — revokes old passport and activates new one without losing any scores or attendance.
- **Workshops & Carnival**: `/volunteer/attendance`, `/volunteer/carnival`, `/volunteer/stall-management`.
- **Offline Mode**: If campus data drops, queued actions appear in the amber banner and sync automatically when connection returns.

## 5. Backups & CSV Exports
- Export Individual Leaderboard, Company Leaderboard, and Certificate Eligibility CSVs from `/admin/leaderboards` and `/admin/certificates` before and after each major session.
- Run `pg_dump` against your production Supabase connection string before Day 1 and periodically during the event.
