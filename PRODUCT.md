# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Four roles share one event platform at OVERTIME 2026 (Articon, RSET Kochi, 18–20 Dec 2026):

- **Participants** — students at the event, often on a phone, checking points, rank, passport stamps, workshops, company assignment and results between activities.
- **Volunteers** — registration desk, workshop, carnival stall, corporate and activity station staff, often standing, one-handed, on mobile data, sometimes offline.
- **Organisers** — the control room, running the event from a laptop: people, passports, teams, judging, liveboards, certificates, audit.
- **Judges** — a focused scoring panel for assigned companies, used briefly and under time pressure.

## Product Purpose

Run the whole OVERTIME 2026 bootcamp event: register participants, assign and replace physical passports, verify attendance and carnival completions, run the corporate simulation and judging, publish live standings, and issue certificates. Success means every desk can complete its task quickly, scores are trustworthy, and a participant always knows where they stand.

## Positioning

One identity anchor (the participant UUID) behind a replaceable physical passport, with every score-bearing write going through a permission-checked, idempotent database function. The app is the operational spine of a live event, not a marketing site.

## Operating Context

- Event-day use on phones (volunteers, participants) and laptops (organisers, judges).
- Unreliable campus wifi; volunteers rely on mobile data and an offline action queue.
- QR passport scanning is the primary volunteer interaction; manual passport entry is always available.
- Scores are append-only and auditable; corrections create new rows rather than deleting history.
- Participants poll their dashboard; stall status and staff feeds use Realtime.

## Capabilities and Constraints

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Supabase (Postgres, Auth, RLS, Realtime), TanStack Query, lucide-react.
- Four portals: participant, volunteer, organiser (admin), judge.
- Participant dashboard is fed by a single `get_my_dashboard` RPC.
- Volunteer writes carry a client-generated idempotency key and may queue in IndexedDB.
- Certificate rule: at least two verified workshop attendances.
- Company score = 90-point weighted judge base + side-quest bonus capped at 10.
- No dark mode requirement; the product is used in bright indoor event spaces.

## Brand Commitments

- Event name: **OVERTIME 2026**, presented with the Articon · RSET Kochi attribution.
- The user's redesign brief is binding: iridescent UI language, vibrant gradients of deep royal purple, electric violet, neon magenta, holographic pink and sunset orange; liquid chrome, glossy 3D accents, translucent glassmorphism, soft aurora glows, flowing gradient ribbons; clean white / soft lavender ground; small, readable text; restrained copy.

## Evidence on Hand

- Working application code and seeded development data in this repository.
- No logo files, photography, or sponsor artwork are present; brand marks must be built from type and CSS, not invented photography.

## Product Principles

1. **The task outranks the decoration.** Every screen is an operating surface; the visual world must never slow a scan, a score, or a correction.
2. **One glance, one answer.** A participant sees points and rank; a volunteer sees the next action; an organiser sees what needs attention.
3. **Trust is visible.** Scores, statuses and permissions read as precise, legible records, not vague summaries.
4. **Works in the room.** Mobile-first touch targets, clear states, and graceful offline behaviour are part of the design.
5. **Small type, clear hierarchy.** Dense information stays readable; no filler copy.

## Accessibility & Inclusion

- Body and placeholder text at least 4.5:1 contrast; large text at least 3:1.
- Keyboard focus visible on every control; reduced-motion preference respected.
- Touch targets sized for one-handed phone use at an event.
