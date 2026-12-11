# OVERTIME 2026 — Complete Production-Ready AI Bootcamp Management Platform

## Role and Objective

Act as a senior full-stack software engineer, solution architect, database engineer, security engineer and product designer.

Build a complete, production-ready, mobile-first event management platform for **OVERTIME 2026**, a three-day AI Bootcamp organised by Articon, Rajagiri School of Engineering & Technology (RSET), Kochi.

This is not a static website, UI prototype or collection of disconnected dashboards.

Build a fully functional application with:

- Real authentication.
- Participant management.
- Physical passport and QR-based identification.
- Passport assignment and replacement.
- Workshop attendance.
- AI Career Carnival stall management.
- Volunteer QR scanning and scoring.
- Corporate Simulation team management.
- Department and executive assignments.
- Individual and company scoring.
- Judge evaluation dashboard.
- Restricted master liveboard.
- Interactive campus map.
- Event activity tracking.
- Certificate eligibility.
- Audit logs.
- CSV exports.
- Offline resilience.

Use the supplied Excalidraw wireframe as the primary visual and operational reference.

Use the event schedule and Primary Technical Requirements PDF as functional references.

Do not ignore or replace the intended workflows in the wireframe with a generic event-management template.

---

# 1. Event Overview

**Event:** OVERTIME 2026 — Three-Day AI Bootcamp  
**Organiser:** Articon, RSET Kochi  
**Dates:** December 18–20, 2026  
**Duration:** Three days, approximately 48 hours on campus.

Expected event scale:

- Approximately 150 registered participants.
- Approximately 50 volunteers, including around 10 organising volunteers.
- 12–16 AI Career Carnival stalls.
- 5 simulated AI companies.
- Approximately 30 participants per company.
- 6 departments per company.
- 5 executive positions per company.
- 2 workshops in total, as confirmed by the organiser.
- 1 AI Treasure Hunt.

The application must work smoothly on:

- Mobile phones.
- Tablets.
- Desktop browsers.

Volunteers will primarily use their personal mobile phones for scanning passports and recording event activities.

The platform has four operational interfaces:

1. Participant Portal.
2. Volunteer Portal.
3. Organiser/Admin Portal.
4. Judge Portal.

All interfaces operate on a shared database and a common participant identity system.

---

# 2. Technology Stack and Architecture

Use the following architecture.

## Frontend

- Next.js with App Router.
- TypeScript.
- Tailwind CSS.
- shadcn/ui or an equivalent component system.
- Responsive mobile-first design.
- PWA support.
- Browser camera access for QR scanning.
- html5-qrcode or an equivalent maintained QR scanning library.
- IndexedDB for offline action queues.
- TanStack Query or equivalent data-fetching and caching.

## Backend

Use Supabase as the primary backend.

- Supabase PostgreSQL.
- Supabase Auth.
- Supabase Edge Functions.
- Supabase Realtime.
- Supabase Storage when necessary.

Use PostgreSQL Row Level Security (RLS) for access control.

## Hosting

- Frontend: Vercel Hobby.
- Database: Supabase Free.
- Authentication: Supabase Auth.
- Backend operations: Supabase Edge Functions.
- Live updates: Supabase Realtime, used selectively.

Do not require an AWS VPS or separate backend server initially.

## Architecture requirements

1. Keep business logic modular.
2. Use Edge Functions for sensitive operations and validated writes.
3. Use direct Supabase queries with RLS for appropriate read-only operations.
4. Do not invoke Edge Functions for every dashboard refresh.
5. Use Realtime selectively.
6. Keep the API/service layer portable so that it can later be migrated to a Bun/Node backend.
7. Never expose the Supabase service-role key in browser code.
8. Keep environment variables outside source code.
9. Use database transactions for operations that must succeed or fail together.

---

# 3. Core Identity Architecture — Participant and Physical Passport System

This is one of the most important parts of the application.

**The participant is registered in the website before the event. The physical passport book is assigned to that existing participant during on-site registration.**

Participants do not self-register for the event and do not generate their own QR codes.

## A. Pre-Event Participant Registration

Before the event, organisers will receive the complete registered participant list.

The organiser imports this list into the website.

Each participant record may contain:

- Full name.
- Registered email address.
- Phone number.
- College.
- Booking ID / Registration ID.
- Other registration details.

The system creates a permanent internal Participant ID (UUID) for each participant.

Example:

Participant ID: `UUID-12345`

At this stage:

- The participant already exists in the system.
- The participant has not yet received a physical passport.
- No Passport Number has been assigned.
- The participant account is awaiting passport assignment.

Do not create a new participant record during physical passport distribution.

## B. Physical Passport Books

Physical passport books will be prepared in advance.

Each passport book already contains:

- A unique QR code.
- A unique Passport Number represented by that QR code.

Example:

`OVT26-00125`

The QR code must encode the Passport Number.

The physical passport is the participant's primary event identification document throughout the bootcamp.

The system must maintain a distinction between:

1. Permanent Participant ID — internal database identity that never changes.
2. Current Passport Number — the identifier printed on the participant's currently assigned physical passport.
3. QR Code — machine-readable representation of the Passport Number.

The QR Code and Passport Number represent the same passport identity, not two independent identifiers.

## C. On-Site Passport Assignment Workflow

During Friday registration, volunteers will have physical passport books with them.

Implement the following exact workflow.

1. Volunteer logs in to the Volunteer Registration Dashboard.
2. Volunteer searches for the pre-registered participant.
3. Search options include:
   - Participant name.
   - Registered phone number.
   - Email address.
   - Booking ID.
4. Volunteer selects the correct participant record.
5. The participant's details are displayed for identity verification.
6. Volunteer scans the QR code printed on the physical passport book.
7. The system extracts the Passport Number from the QR code.
8. The system checks whether the Passport Number is valid and unassigned.
9. Display a confirmation screen.

Example:

Participant: Sanay George Varghese

Registration ID: REG-00125

Passport Number: OVT26-00125

Action: Assign this passport?

10. Volunteer confirms.
11. The Passport Number is linked to the selected participant's permanent Participant ID.
12. The participant record is updated with the active Passport Number.
13. The account becomes ready for participant login.
14. Display a successful assignment message.

### Assignment rules

- One active Passport Number can belong to only one participant.
- One participant can have only one active Passport Number.
- A Passport Number already assigned to another active participant must be rejected.
- Do not silently overwrite existing assignments.
- Assignment operations must be transactional.
- Every assignment must record the volunteer who performed it and its timestamp.

## D. Participant Login

After receiving their physical passport, participants use the Passport Number as their username.

Example:

Username: `OVT26-00125`

Password: Assigned or created through the configured account activation process.

The login system must resolve the current active Passport Number to the participant's existing Supabase Auth account.

The participant must not need to enter their email address.

Use Supabase Auth securely with a username-to-auth-account mapping.

Supabase Auth's standard email/password mechanism can be used internally with generated internal email identifiers if required.

The generated internal email must never be shown to participants or treated as a real contact address.

### Authentication rules

- Participants cannot log in using unassigned Passport Numbers.
- Replaced or revoked Passport Numbers cannot be used for new login attempts.
- The permanent Auth user ID remains unchanged when a passport is replaced.
- Passwords must never be stored in plaintext.
- Email confirmation should be disabled because the event uses internally provisioned accounts.
- Public participant signup should be disabled.

## E. Lost or Damaged Passport — Replacement Workflow

Passport replacement is a mandatory feature.

If a participant loses or damages their physical passport, they approach a registration volunteer or organiser to request another one.

Implement this exact workflow.

1. Volunteer opens Passport Management / Replacement.
2. Volunteer searches for the participant using:
   - Name.
   - Phone number.
   - Email.
   - Registration ID.
   - Current Passport Number, if known.
3. Volunteer verifies the participant's identity.
4. The participant's existing record is displayed.
5. Volunteer scans the QR code from a new physical passport book.
6. The system extracts the new Passport Number.
7. Check that the new Passport Number is valid and unassigned.
8. Display a confirmation screen.

Example:

Participant: Sanay George Varghese

Permanent Participant ID: UUID-12345

Previous Passport: OVT26-00125

New Passport: OVT26-00342

Replacement reason: Lost passport.

Action: Replace existing passport?

9. Volunteer confirms.
10. The old Passport Number is marked as replaced/revoked.
11. The new Passport Number becomes the active Passport Number.
12. The participant's existing account remains unchanged.
13. The participant can now log in using the new Passport Number.

### Critical replacement rules

Replacing a passport must never:

- Create a new participant account.
- Create a new Auth user.
- Delete the previous passport history.
- Delete or reset attendance records.
- Delete scores.
- Reset individual rank.
- Change company assignment.
- Change department assignment.
- Reset certificate eligibility.
- Delete completed activity records.

Every event record must remain associated with the permanent Participant ID.

Only the active Passport Number changes.

The old Passport Number must immediately become invalid for future login and participant identification.

Preserve the complete passport assignment history.

## F. Passport Assignment History

Maintain a dedicated passport assignment history table.

Fields:

- Assignment ID.
- Participant ID.
- Passport Number.
- Assignment status.
- Assigned timestamp.
- Assigned by.
- Revoked/replaced timestamp.
- Revoked by.
- Replacement reason.
- Previous Passport Number, where applicable.

Statuses:

- Active.
- Replaced.
- Revoked.

Only one active assignment per participant.

Passport Numbers must be globally unique.

Use transactions and unique constraints to avoid concurrent assignment conflicts.

---

# 4. User Roles and Permissions

Implement four roles.

## A. Participant

Participants can:

- Log in using current Passport Number and password.
- View their personal profile.
- View their active Passport Number.
- View their individual score and rank.
- View their completed and pending activities.
- View workshop attendance.
- View carnival stall details and status.
- View their performance tiers.
- View their company assignment.
- View their department assignment.
- View company members and executives.
- View their personal corporate contributions.
- View side quests.
- View the interactive campus map.
- View certificate eligibility.

Participants must not:

- Access the full individual leaderboard.
- View other participants' private scores.
- Modify their scores.
- Record attendance.
- Change passport assignments.
- Modify company assignments.
- Change stall status.
- Access organiser or volunteer operations.

## B. Volunteer

Volunteers can:

- Log in.
- View assigned stations.
- Search registered participants.
- Assign physical passports during registration if authorised.
- Scan Passport QR codes.
- Manually search by Passport Number.
- Record workshop attendance.
- Record carnival performance tiers.
- Record side-quest completions.
- Update assigned stall status.
- View company and department structures.
- View authorised event operations.
- View the restricted master liveboard.

Volunteers must only perform actions permitted by their assigned permissions.

Provide a permission distinction between:

- Registration volunteer.
- Carnival stall volunteer.
- Workshop volunteer.
- Corporate Simulation volunteer.
- Organising volunteer.

Do not give all volunteers unrestricted admin privileges.

## C. Organiser / Admin

Organisers can:

- Import participant registration lists.
- Manage participant records.
- Create and manage volunteer accounts.
- Assign volunteer permissions.
- Assign and replace passports.
- View passport history.
- Configure workshops.
- Configure carnival stalls.
- Assign volunteers.
- Configure scoring.
- Generate company teams.
- Manually edit company assignments.
- Assign executive roles.
- Configure departments.
- Manage side quests.
- View all scoreboards.
- Override or revoke incorrect scores.
- View audit logs.
- Export records.
- Finalise results.
- Configure certificate eligibility.

## D. Judge

Judges have a separate dashboard.

They can:

- View assigned companies.
- View evaluation criteria.
- Enter company scores.
- Add remarks.
- Save drafts.
- Submit evaluations.
- View submission status.

Judges cannot edit participant scores, attendance, passport assignments or company memberships.

---

# 5. Participant Dashboard

Build a mobile-first participant dashboard.

## A. Overview

Display:

- Participant name.
- Active Passport Number.
- Total individual points.
- Individual rank.
- Completed activities.
- Pending activities.
- Company name.
- Department.
- Executive leadership.

Example:

Rank #14 of 150.

Do not show the full individual leaderboard.

## B. Digital Passport

Create a digital representation of the physical passport.

Show activities under:

- Workshops.
- AI Career Carnival.
- Corporate Simulation.
- Departmental tasks.
- Side quests.
- Talent Show.
- Campfire activities.
- AI Treasure Hunt.

Every activity record should show:

- Activity name.
- Completion status.
- Date/time.
- Points earned.
- Performance tier, where applicable.

## C. Workshops

There are exactly two workshops in the confirmed event configuration.

Allow participants to view:

- Workshop name.
- Resource person.
- Description.
- Timing.
- Venue.
- Attendance status.

The certificate eligibility requirement must be configurable.

Initial configuration: attendance at both workshops.

Only actual attendance records count. Enrollment does not count as attendance.

## D. AI Career Carnival

Display:

- Interactive campus map.
- Stall directory.
- Availability.
- Stall descriptions.
- Sponsor details.
- Challenge information.
- Prerequisites.
- Session timings.
- Completed stalls.
- Pending stalls.
- Earned tiers.
- Points.

Performance tiers:

- Participation.
- 2nd Place.
- 1st Place.

Point values must be configurable by organisers.

## E. Corporate Simulation

Show:

- Assigned company.
- Company description.
- Company members.
- Executive leadership.
- Assigned department.
- Department members.
- Department challenges.
- Personal contribution records.
- Completed side quests.
- Individual points earned.

Do not add company scores to individual participant scores.

## F. Sponsor Branding

Add a configurable sponsor logo/banner section on the digital passport or scorecard.

Organisers should be able to update:

- Sponsor name.
- Logo.
- URL.
- Display priority.

---

# 6. Volunteer Operations Dashboard

The volunteer dashboard is a core operational interface.

Prioritise fast workflows, minimal clicks and large mobile touch targets.

## A. Volunteer Home

Display:

- Assigned activities.
- Assigned workshops.
- Assigned stalls.
- Recent scans.
- Recent submissions.
- Pending offline actions.
- Operational alerts.

## B. Registration and Passport Assignment

Create a dedicated registration dashboard.

Support:

- Search pre-registered participants.
- Scan physical passport QR.
- Manual Passport Number entry if QR scanning fails.
- Verify participant details.
- Confirm passport assignment.
- Detect already assigned passports.
- Detect duplicate assignments.
- Replace lost or damaged passports.
- Display passport history.
- Record replacement reasons.

Only authorised registration volunteers and organisers can perform passport assignment and replacement.

## C. QR Scanner

Implement camera-based QR scanning.

Requirements:

- Request camera permission.
- Support mobile rear cameras.
- Provide clear scanning feedback.
- Extract Passport Number.
- Resolve the current active assignment.
- Display participant details.
- Display relevant activity history.
- Provide manual Passport Number search.
- Handle invalid and revoked Passport Numbers.
- Prevent duplicate activity submission.

Do not award points just because a QR was scanned.

Require confirmation before recording an activity.

## D. Workshop Attendance

Workflow:

1. Select assigned workshop.
2. Scan Passport QR.
3. Resolve participant.
4. Verify participant.
5. Check existing attendance.
6. Record attendance.
7. Display success or duplicate warning.

One attendance per participant per workshop unless corrected by an organiser.

## E. Carnival Scoring

Workflow:

1. Select assigned stall.
2. Scan Passport QR.
3. Verify participant.
4. Display selected stall.
5. Select performance tier.
6. Retrieve configured points automatically.
7. Confirm submission.
8. Update participant completion and score.

Prevent duplicate scoring for the same participant at the same single-entry stall.

## F. Stall Management

Volunteers/stall leads can update their assigned stall status:

- Open / Free.
- In Session.
- Closed / On Break.

Allow optional countdown and next-batch time.

Show last update time.

---

# 7. Corporate Simulation

Create a complete Corporate Simulation management module.

The event has five simulated companies, each containing approximately 30 participants.

Each company contains six departments with approximately five members each.

Departments:

1. Client Intelligence & Research.
2. Product & Experience Design.
3. AI Engineering & Development.
4. AI Evaluation & Safety.
5. Deployment & Infrastructure.
6. Business Strategy & Finance.

## A. Team Randomisation

Allow organisers to:

- Select eligible participants.
- Generate five companies.
- Randomly allocate participants.
- Balance company sizes.
- Randomly assign departments.
- Balance department sizes.
- Save assignments.
- Regenerate assignments before final confirmation.

Prevent duplicate company or department assignments.

## B. Manual Editing

Allow authorised organisers to:

- Move participants between companies.
- Move participants between departments.
- Handle dropouts.
- Replace inactive participants.
- Correct assignments.

All changes must be audited.

## C. Executive Assignments

Each company has five executive roles:

- CEO.
- CTO.
- COO.
- CPO.
- CFO.

Select executives from the existing company members.

Prevent duplicate executive positions by default.

Allow authorised manual replacement.

## D. Company Roster

Show:

- Company name.
- Members.
- Department breakdown.
- Executives.
- Department tasks.
- Completion status.
- Company score.

Participants and volunteers can view rosters according to permissions.

## E. Corporate Simulation Timeline

Include:

- 4:00–4:10 PM: Company Formation & Executive Selection.
- 4:10–4:20 PM: Problem Statement Briefing.
- 4:20–4:35 PM: Company Preparation & Planning.
- 4:35–5:15 PM: Departmental Challenges & Side Quests.
- 5:15–5:40 PM: Interdepartmental Collaboration.
- 5:40–5:50 PM: Surprise Client Update.
- 5:50–6:15 PM: Final Company Integration.
- 6:15–6:45 PM: Company Presentations.
- 6:40–7:00 PM: Judging & Preliminary Results.

Organisers can update the current phase.

Do not automatically modify or close scores when a scheduled time passes.

---

# 8. Side Quest Management

Organisers can create and manage side quests.

Each side quest contains:

- Name.
- Description.
- Difficulty.
- Points.
- Eligible companies.
- Active/inactive status.
- Optional timing.

Default difficulty values:

- Easy: 5 points.
- Medium: 10 points.
- Hard: 20 points.

**Each side quest can only be completed once per company.**

When a side quest is completed:

- Record the company completion.
- Record the participant(s) who contributed.
- Award individual contribution credit according to the configured rules.
- Calculate the company bonus separately.

Company side-quest bonus must be capped at 10 points total.

A company must never receive more than 10 bonus points from all side quests combined.

Show:

- Completed side quests.
- Pending side quests.
- Company completion.
- Individual contributors.
- Individual points.
- Company bonus.
- Remaining bonus allowance.

Keep individual and company scores completely separate.

---

# 9. Company Scoring and Judge Dashboard

The company evaluation model uses:

| Criterion | Weight |
|---|---:|
| Departmental Challenges | 35% |
| Interdepartmental Collaboration | 20% |
| Final Integrated Solution | 25% |
| Final Presentation | 10% |
| Side Quest Bonus | Up to 10 points |

The first four criteria form a 90-point weighted base score.

The side-quest bonus adds up to 10 points.

Maximum company score: 100 points.

Judges enter raw scores on a defined scale, preferably 0–100.

The system calculates each weighted contribution.

Do not treat side quests as an unlimited percentage.

## A. Judge Dashboard

Display:

- Assigned companies.
- Company details.
- Evaluation criteria.
- Score inputs.
- Weighted score preview.
- Feedback field.
- Save draft.
- Submit evaluation.

Lock submitted evaluations unless an organiser reopens them.

Store each judge's evaluation independently.

## B. Presentation Management

Support:

- Random selection of one company for public stage presentation.
- Assignment of the other four companies to two judges.
- Two company presentations per judge.
- Start/end timestamps.
- Presentation duration.
- Time overrun.
- Configurable penalties.

The public-stage company selection must be recorded.

Do not invent penalty values.

## C. Judge Aggregation

Support multiple judges.

Use an organiser-configurable aggregation method, such as average of valid judge evaluations.

Do not overwrite one judge's score with another's.

Allow organisers to finalise company rankings.

---

# 10. Individual Scoring System

Maintain an independent individual score ledger.

Individual point sources:

- Workshop attendance.
- Carnival performance.
- Individual departmental task contributions.
- Side-quest contributions.
- Talent Show.
- Campfire activities.
- AI Treasure Hunt.
- Other configured activities.

Every score record must contain:

- Participant ID.
- Activity ID.
- Category.
- Points.
- Performance tier.
- Awarded by.
- Timestamp.
- Related company, if applicable.
- Related department, if applicable.
- Source record ID.
- Status: active, corrected or revoked.

Prevent duplicate single-entry activities.

Score corrections must preserve the original record and create an audit entry.

Individual total must be calculated only from valid individual transactions.

**Never add a company's score to the individual scores of its members.**

---

# 11. Restricted Master Liveboard

Create a master liveboard visible only to organisers and authorised volunteers.

Participants must not have access to it or its underlying private data.

## A. Individual Leaderboard

Display:

- Rank.
- Participant name.
- Current Passport Number.
- Total individual points.
- Company.
- Department.
- Completed activities.

Filters:

- Carnival.
- Workshops.
- Side quests.
- Corporate individual contributions.
- Night activities.
- Treasure Hunt.
- Overall.

Allow CSV export.

## B. Company Leaderboard

Display:

- Rank.
- Company.
- Departmental challenge score.
- Collaboration score.
- Integrated solution score.
- Presentation score.
- Side-quest bonus.
- Penalties.
- Final total.

Show judging and finalisation status.

## C. Live Updates

Update relevant displays when:

- Scores are awarded.
- Scores are corrected.
- Side quests are completed.
- Judge evaluations are submitted.
- Company results are finalised.
- Stall status changes.

Use Realtime selectively or efficient polling.

Enforce permissions at database level.

---

# 12. Interactive Campus Map and Stall Directory

Create an interactive illustrated campus map.

Include:

- 12–16 AI Career Carnival stalls.
- Workshop venues.
- Help desks.
- Other relevant event locations.

Do not invent real campus coordinates or stall locations.

Use configurable placeholder positions initially.

Provide an organiser map editor to reposition markers.

## A. Stall Availability

Use these states:

- Green: Open / Free.
- Orange: In Session / Busy.
- Red or grey: Closed / On Break.

Display a legend.

Status changes should propagate to participant maps.

## B. Stall Detail Card

Show:

- Stall number.
- Role title.
- Description.
- Sponsor name and logo.
- Challenge details.
- Prerequisites.
- Required equipment.
- Session timing.
- Batch duration.
- Current availability.
- Next-batch time.

Provide both map and list views.

---

# 13. Other Event Activities

## A. AI Treasure Hunt

Create a Sunday Treasure Hunt module.

Allow organisers to:

- Create teams or use existing teams/houses.
- Define checkpoints.
- Record completion.
- Award configured points.
- View team results.

Keep team and individual scores separate unless individual rewards are explicitly configured.

## B. Talent Show

Allow authorised volunteers to:

- Register individual or group performances.
- Record participants.
- Record participation.
- Award configured points.

## C. Campfire and Night Activities

Create a generic activity management module.

Organisers can configure:

- Activity name.
- Description.
- Category.
- Timing.
- Point rules.
- Assigned volunteer.
- Eligibility.
- Completion records.

---

# 14. Event Schedule Management

Allow organisers to configure event activities and schedules.

Initial schedule:

## Friday — December 18

- 4:45–5:30 PM: Participant Registration and Passport Distribution.
- 5:30–6:00 PM: Welcome & Inauguration.
- 6:00–7:00 PM: Event Orientation.
- 7:00–8:00 PM: Dinner.
- 8:00–9:00 PM: Campfire & Networking.
- Two workshops in total, with final timings configurable.
- Interactive Session.
- Wind-up and Room Allocation.
- Rest.

## Saturday — December 19

- 6:00–6:30 AM: Freshen Up.
- 6:30–7:30 AM: Morning Jog & Fitness.
- 7:30–8:00 AM: Freshen Up.
- 8:00–9:00 AM: Breakfast.
- 9:00 AM–1:00 PM: AI Career Carnival.
- 1:00–3:00 PM: Lunch & Break.
- 3:00–4:00 PM: Expert Workshop, if retained in the final two-workshop configuration.
- 4:00–7:00 PM: AI Corporate Simulation.
- 7:00–8:00 PM: Dinner.
- 8:00–9:30 PM: Campfire & Talent Show.
- 9:30–9:45 PM: Break.
- 9:45–11:00 PM: Interactive Night Session.
- 11:00–11:30 PM: Wind-up and Room Allocation.

## Sunday — December 20

- 6:00–6:30 AM: Freshen Up.
- 6:30–7:00 AM: Team Assembly.
- 7:00–8:30 AM: AI Treasure Hunt.
- 8:30–9:30 AM: Breakfast.
- 9:30–11:00 AM: Final AI Career Carnival.
- 11:00 AM–12:30 PM: Closing Ceremony & Prize Distribution.
- 12:30–1:00 PM: Luggage Collection & Departure.

Do not create a third workshop from older schedule documents.

The confirmed configuration is two workshops.

---

# 15. Certificate Eligibility

Create a certificate eligibility module.

Initial rule:

- Two workshops exist.
- Attendance at both workshops is required.

Make the number of required workshops configurable.

Only verified attendance records count.

Display:

- Eligible.
- Not yet eligible.
- Pending verification.

Organisers can review and finalise eligibility.

Allow CSV export.

Do not automatically issue certificates without organiser approval.

---

# 16. Database Architecture

Create a normalised PostgreSQL database.

At minimum, create the following tables or equivalent structures:

### Identity and authentication

1. profiles
2. participants
3. volunteers
4. judges
5. user_roles
6. passport_assignments
7. registration_imports

### Workshops and attendance

8. workshops
9. workshop_attendance

### Carnival

10. stalls
11. stall_assignments
12. stall_status_history
13. carnival_completions
14. performance_tiers

### Corporate Simulation

15. companies
16. departments
17. company_memberships
18. executive_assignments
19. departmental_tasks
20. task_completions

### Side quests and judging

21. side_quests
22. side_quest_completions
23. judge_assignments
24. company_evaluations
25. presentations

### Scoring and activities

26. score_transactions
27. company_score_components
28. event_activities
29. activity_completions

### Administration

30. audit_logs
31. sponsor_assets
32. event_settings
33. leaderboard_snapshots, if useful.

Use UUID primary keys.

Add:

- Foreign keys.
- Unique constraints.
- Appropriate indexes.
- Timestamps.
- Status fields.
- Transactions.
- Audit records.

## Critical identity relationships

All event data must reference the permanent Participant ID.

Do not use Passport Number as the foreign key for:

- Attendance.
- Scores.
- Company assignments.
- Department assignments.
- Activity completions.
- Certificate eligibility.

Passport Numbers are replaceable identifiers.

The permanent Participant ID is the identity anchor.

The passport assignment table maps the current or historical Passport Number to the permanent Participant ID.

---

# 17. Business Rules and Data Integrity

Enforce these rules at the database/backend level.

1. Every participant has a permanent UUID.
2. A participant can have only one active Passport Number.
3. A Passport Number can have only one active participant assignment.
4. Passport replacement preserves the participant account.
5. Replaced Passport Numbers are invalid for new login and scanning.
6. A participant cannot belong to multiple companies simultaneously.
7. A participant cannot belong to multiple departments simultaneously.
8. Each company targets 30 members.
9. Each company has six departments.
10. Each department targets five members.
11. Each company has five executive positions.
12. Executive assignments must belong to the company.
13. Workshop attendance cannot be duplicated.
14. Carnival completion cannot be duplicated for a single-entry stall.
15. Side quests can be completed once per company.
16. Company side-quest bonus is capped at 10.
17. Individual and company scores remain separate.
18. Participants cannot modify their own scores.
19. Volunteers cannot override scores unless authorised.
20. Judges cannot modify participant scores.
21. Every manual score correction is audited.
22. Finalised results require authorised reopening.
23. QR replacement history must be retained.
24. Concurrent submissions must not create duplicate records.

Use database transactions and constraints instead of relying only on frontend checks.

---

# 18. Offline Resilience and PWA

The application must handle unstable campus internet.

Implement:

- Installable PWA.
- Cached application shell.
- IndexedDB action queue.
- Offline indicator.
- Pending synchronisation count.
- Retry mechanism.
- Idempotent submissions.
- Conflict handling.
- Clear synchronisation status.

For offline QR scanning:

- Allow manual Passport Number entry if scanning lookup fails.
- Clearly indicate whether participant details have been verified.
- Queue eligible actions with unique idempotency keys.
- Do not report queued actions as successfully saved.
- Show pending, synchronised and failed states.

Do not store passwords, access tokens or unnecessary sensitive participant information in IndexedDB.

If the system cannot verify the current passport assignment while offline, mark the operation as pending verification rather than treating it as final.

When connectivity returns, validate the Passport Number and assignment state before committing the action.

---

# 19. Security

Implement:

- Supabase RLS.
- Server-side role verification.
- Permission checks for every privileged action.
- Secure username authentication mapping.
- Secure session management.
- Input validation.
- Rate limiting where appropriate.
- QR identifier validation.
- Duplicate submission protection.
- Audit logging.
- Protection against score manipulation.
- Secure service-role key handling.

Never trust roles or scores supplied by the browser.

Participants must never access other participants' private records by modifying API requests.

Volunteers must not be able to grant themselves organiser access.

Organisers should be able to revoke volunteer access.

---

# 20. Performance and Supabase Free Optimisation

Design for:

- 150 participants.
- Approximately 50 volunteers.
- Approximately 30–40 simultaneous volunteer readers/writers during peak carnival periods.
- Occasional organiser and judge operations.

Use:

- Small API responses.
- Indexed queries.
- Pagination.
- Aggregated score queries.
- Cached reference data.
- Direct RLS-protected reads.
- Edge Functions for sensitive writes.
- Selective Realtime.
- Sensible dashboard refresh intervals.

Do not invoke Edge Functions for every dashboard refresh.

Use polling or direct database reads for ordinary participant dashboard updates.

Prioritise Realtime for:

- Organiser dashboards.
- Volunteer operational screens.
- Stall status.
- Selected corporate simulation operations.

Do not subscribe all 200 users to every Realtime event.

Monitor:

- Database size.
- Egress.
- Edge Function invocations.
- Realtime connections.
- Realtime messages.

---

# 21. UI/UX Requirements

Use the supplied Excalidraw wireframe as the primary design reference.

Preserve its three principal interfaces:

1. Participant.
2. Volunteer.
3. Organiser.

Add the Judge Dashboard.

The design should be modern, professional and appropriate for an AI bootcamp.

### Participant interface

- Mobile-first.
- Visually engaging.
- Digital passport experience.
- Clear scores and activity completion.
- Easy stall discovery.

### Volunteer interface

- Extremely fast and simple.
- Large scan controls.
- Minimal navigation.
- Large touch targets.
- Clear success/error states.
- No unnecessary data entry.

### Organiser interface

- Data-dense.
- Efficient tables.
- Search and filtering.
- Assignment management.
- Live operational overview.
- Audit history.

### Judge interface

- Focused evaluation layout.
- Clear criteria.
- Easy score entry.
- Submission confirmation.
- No unrelated administrative controls.

Use consistent typography, spacing, colours and components.

Avoid excessive gradients, animations and decorative elements.

Support light and dark themes if practical.

---

# 22. Required Routes

### Authentication

- /login
- /unauthorised
- /password-recovery

### Participant

- /participant/dashboard
- /participant/passport
- /participant/workshops
- /participant/carnival
- /participant/map
- /participant/company
- /participant/activities
- /participant/results

### Volunteer

- /volunteer/dashboard
- /volunteer/registration
- /volunteer/passport-assignment
- /volunteer/passport-replacement
- /volunteer/scan
- /volunteer/attendance
- /volunteer/carnival
- /volunteer/side-quests
- /volunteer/company-operations
- /volunteer/stall-management
- /volunteer/activity-scoring

### Organiser

- /admin/dashboard
- /admin/participants
- /admin/import
- /admin/passports
- /admin/passport-history
- /admin/volunteers
- /admin/permissions
- /admin/workshops
- /admin/stalls
- /admin/map-editor
- /admin/companies
- /admin/team-randomizer
- /admin/departments
- /admin/side-quests
- /admin/scoring
- /admin/judges
- /admin/leaderboards
- /admin/activities
- /admin/certificates
- /admin/audit-logs
- /admin/settings

### Judges

- /judge/dashboard
- /judge/companies
- /judge/evaluation
- /judge/submissions

All routes must enforce permissions on the server/database side.

Hiding navigation items is not sufficient.

---

# 23. Development Plan

Implement the platform in stages.

## Stage 1 — Foundation

- Inspect the supplied wireframe.
- Inspect all event documents.
- Set up Next.js.
- Configure Supabase.
- Create database migrations.
- Configure RLS.
- Implement authentication.
- Implement role management.
- Create common layouts.

## Stage 2 — Participant Import and Passport System

- Import registered participant list.
- Create permanent participant records.
- Implement participant search.
- Implement physical passport assignment.
- Implement Passport Number login.
- Implement passport replacement.
- Implement assignment history.
- Test account preservation during replacement.

This stage is critical and must be completed before other event workflows depend on participant identity.

## Stage 3 — Participant Portal

- Participant dashboard.
- Digital passport.
- Workshop attendance view.
- Carnival view.
- Company and department view.
- Individual score and rank.
- Certificate eligibility.

## Stage 4 — Volunteer Operations

- Volunteer dashboard.
- Station assignment.
- QR scanner.
- Manual Passport Number lookup.
- Workshop attendance.
- Carnival scoring.
- Stall status.
- Side-quest scoring.

## Stage 5 — Corporate Simulation

- Company creation.
- Team randomisation.
- Department allocation.
- Executive assignments.
- Manual team editing.
- Side-quest management.
- Separate individual/company scoring.

## Stage 6 — Judges and Liveboard

- Judge dashboard.
- Evaluation.
- Weighted scoring.
- Presentation management.
- Company ranking.
- Restricted master liveboard.
- CSV export.
- Audit log.

## Stage 7 — Campus Map and Activities

- Campus map.
- Stall directory.
- Live stall availability.
- Treasure Hunt.
- Talent Show.
- Campfire activities.

## Stage 8 — Production Readiness

- Offline queue.
- Synchronisation.
- Security review.
- Permission tests.
- Duplicate prevention tests.
- Concurrency tests.
- Mobile camera tests.
- Backup and export instructions.
- Deployment documentation.

---

# 24. Acceptance Tests

The application must pass these tests before being considered complete.

## Participant Registration and Passport

- Organiser can import 150 registered participants.
- Every participant gets a permanent UUID.
- Participants initially have no active Passport Number.
- Volunteer can search for an existing participant.
- Volunteer can scan a physical passport QR.
- Passport Number is assigned to the selected participant.
- Duplicate assignment is rejected.
- Participant can log in using Passport Number and password.

## Passport Replacement

- Volunteer can find an existing participant.
- Volunteer can scan a new physical passport.
- Old Passport Number is revoked.
- New Passport Number becomes active.
- Participant's permanent UUID remains unchanged.
- Auth account remains unchanged.
- All attendance and scores remain intact.
- Previous company and department assignments remain intact.
- Old Passport Number cannot be used for future login.
- Complete passport assignment history remains available.

## Workshops

- Attendance is recorded through QR scanning.
- Duplicate attendance is prevented.
- Certificate eligibility uses the configured two-workshop requirement.

## Carnival

- Volunteer can manage assigned stalls.
- Stall availability updates.
- QR scanning resolves the current active Passport Number.
- Correct performance tier is recorded.
- Correct points are awarded.
- Duplicate stall completion is rejected.

## Corporate Simulation

- 150 participants can be allocated to five companies.
- Six departments are created per company.
- Executive positions can be assigned.
- Manual changes work.
- Assignment changes are audited.

## Side Quests

- Each quest can be completed only once per company.
- Individual credit is recorded separately.
- Company bonus is capped at 10 points.

## Judges

- Judges can access assigned companies.
- Evaluations are stored independently.
- Weighted calculations are correct.
- Finalisation is organiser-controlled.

## Leaderboards

- Individual and company leaderboards are separate.
- Participants can see only their own rank.
- Volunteers and organisers can access the restricted master liveboard.
- Score corrections update rankings.
- CSV exports are accurate.

## Performance and Reliability

Test with:

- 150 participant accounts.
- 50 volunteer accounts.
- Approximately 200 concurrent sessions.
- 30–40 simultaneous volunteer operations.
- Concurrent score submissions.
- Repeated QR scans.
- Multiple passport replacement attempts.
- Network interruptions.
- Duplicate submissions.
- Reconnection and offline synchronisation.

---

# 25. Final Delivery Requirements

Deliver:

1. Complete Next.js source code.
2. Database schema and migrations.
3. Supabase RLS policies.
4. Edge Functions.
5. Authentication implementation.
6. Passport assignment and replacement system.
7. Seed/demo data.
8. Environment variable example.
9. Deployment instructions.
10. Admin setup guide.
11. Volunteer operating guide.
12. Testing instructions.
13. Backup/export instructions.

Use realistic development data, but keep demo and production environments separate.

Do not leave critical functionality as placeholder buttons.

Do not claim a feature is implemented if it is only visually represented.

Prioritise operational correctness, data integrity, security and reliability over superficial visual polish.

The final product must be ready to configure and deploy for the OVERTIME 2026 event.