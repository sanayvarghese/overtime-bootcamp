---
name: OVERTIME 2026
description: Iridescent event-operations portal for the Articon AI Bootcamp
colors:
  royal: "#4c1d95"
  electric: "#7c3aed"
  magenta: "#c026d3"
  holo: "#f472b6"
  sunset: "#fb923c"
  ink: "#1b1230"
  muted: "#6e6485"
  ground: "#fbfaff"
  line: "#ebe4fb"
  success: "#059669"
  warning: "#d97706"
  danger: "#e11d48"
typography:
  display:
    fontFamily: "Sora, Manrope, system-ui, sans-serif"
    fontSize: "2.6rem"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Sora, Manrope, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Sora, Manrope, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.12em"
  micro:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "9px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.12em"
  caption:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "10px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.12em"
  meta:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  body-lg:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "18px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.electric}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.royal}"
  button-outline:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  card:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "20px"
  input:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  badge:
    backgroundColor: "{colors.electric}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
---

# Design System: OVERTIME 2026

## Overview

**Creative North Star: "The Iridescent Control Room"**

OVERTIME 2026 is an operating surface for a live event, not a marketing site. The ground stays white and soft lavender so dense operational data reads instantly; the iridescent world lives in the instruments — glass panels, a chrome orb, gradient ribbons, and a five-stop accent that appears only where it does a job. The result should feel like a premium event credential translated into software: luminous, precise, and calm enough to use at a registration desk.

The system refuses the flat slate admin template and the identical-card grid. Depth comes from translucent glass, a 1px white top highlight, and an ambient violet shadow rather than heavy borders. Motion is one authored gesture — the aurora drifts, the ribbon flows, the orb turns, cards lift — never scattered effects.

**Key Characteristics:**
- White / soft lavender ground with a fixed, low-opacity aurora.
- Translucent glass panels with a white top highlight and ambient violet shadow.
- A five-stop iridescent gradient reserved for primary actions, active navigation, progress fills, and the chrome orb; icon tiles are soft violet/magenta chips.
- Small, high-contrast type: 13px body, 11px labels, 15px card titles.
- Rounded, pill-shaped controls; one glossy 3D orb as the recurring signature.

## Colors

The palette is a white-lavender neutral field interrupted by a single iridescent spectrum. The spectrum is an accent system, never a reading surface.

### Primary
- **Deep Royal** (#4c1d95): the darkest gradient stop; primary button depth, active states, and the orb's shadow side.
- **Electric Violet** (#7c3aed): the working accent; primary buttons, focus rings, active nav, and the soft icon chips.
- **Neon Magenta** (#c026d3): the middle gradient stop; badges, progress fills, and the second icon-tile tone.
- **Holographic Pink** (#f472b6): the warm edge of the spectrum; company and carnival accents.
- **Sunset Orange** (#fb923c): the terminal gradient stop; activity and warning-adjacent accents.

### Neutral
- **Lavender White** (#fbfaff): the page ground; every screen starts here.
- **Deep Ink** (#1b1230): primary text and headings.
- **Muted Violet-Grey** (#6e6485): secondary text, descriptions, table headers.
- **Hairline Lavender** (#ebe4fb): borders, dividers, table rules.
- **Glass White** (rgba(255,255,255,0.66–0.9)): card and header surfaces.

### Semantic
- **Success Green** (#059669): verified, submitted, active.
- **Warning Amber** (#d97706): pending, drafts, offline queue.
- **Danger Rose** (#e11d48): errors, rejected scans, access denied.

### Named Rules
**The 10% Gradient Rule.** The full five-stop iridescent gradient covers no more than about 10% of any screen. Its rarity is what makes it read as premium; flooding a surface with it turns the interface into decoration.

**The White Ground Rule.** The reading surface stays white or lavender-white. Gradients may tint a hero panel or an icon tile, but body copy and data always sit on the neutral ground.

## Typography

**Display Font:** Sora (with Manrope, system-ui fallback)
**Body Font:** Manrope (with system-ui fallback)

**Character:** Sora gives headings a precise, slightly technical geometry; Manrope keeps dense operational text warm and legible at small sizes. The pairing is modern without being trendy.

### Hierarchy
- **Display** (600, 2.6rem, 1.08): the login hero only; the one place the type is allowed to be large.
- **Headline** (600, 1.5rem, 1.2): page titles and dashboard heroes.
- **Title** (600, 0.9375rem, 1.3): card titles and section headings.
- **Body** (400, 0.8125rem, 1.6): descriptions, table cells, list rows; measure kept under 75ch.
- **Label** (500, 0.6875rem, 0.12em uppercase): stat labels, table headers, metadata.
- **Supporting steps** (9px micro, 10px caption, 12px meta, 14px body-large): icon labels, dense metadata, and form inputs. These are the only additional sizes in the ramp.

### Named Rules
**The Small Type Rule.** Body copy is 13px and labels are 11px. Do not inflate operational text to fill space; use whitespace and hierarchy instead.

## Layout

A centered `max-w-6xl` column with 16px side gutters and 28px vertical page padding. Dashboards open with a full-width hero panel, then a single instrument row (2 columns on mobile, 4 on desktop), then task sections in 1–2 column grids. Cards use 20px internal padding and 16px gaps. The sticky header is 64px tall with a 2px gradient ribbon above it. Mobile is the primary volunteer surface: controls stay at least 40px tall, and navigation collapses to a glass drawer below 1024px.

## Elevation & Depth

Depth is a hybrid of glass and ambient shadow. Surfaces are translucent white with a 20px backdrop blur and a 1px white top highlight; the shadow is violet-tinted and diffuse, never a hard offset. Hover lifts a card 2px and deepens the shadow. The chrome orb is the only element with a true 3D treatment: layered radial highlights, a rotating conic sheen, and an inset shadow.

### Shadow Vocabulary
- **Ambient** (`0 1px 2px rgba(76,29,149,.04), 0 18px 44px -24px rgba(76,29,149,.24)`): resting cards, panels, header.
- **Lift** (`0 2px 4px rgba(76,29,149,.05), 0 28px 60px -28px rgba(124,58,237,.38)`): hovered cards and open menus.
- **Accent Glow** (`0 10px 24px -10px rgba(124,58,237,.62)`): primary buttons and gradient icon tiles.

### Named Rules
**The Glass-Is-A-Surface Rule.** Blur and translucency belong to panels that hold content. Do not use glass as a decorative overlay on empty space.

## Shapes

Cards use an 18px radius (`rounded-2xl`), inputs and buttons 12px (`rounded-xl`), badges and navigation pills a full pill. The recurring silhouette is the circle: the chrome orb, avatar chips, status dots, and the circular stamp markers. Borders are 1px lavender hairlines, never heavy strokes. The gradient ribbon is a 2px line, not a band.

## Components

### Buttons
- **Shape:** 12px radius (`rounded-xl`); 40px default height, 32px small, 48px large.
- **Primary:** five-stop violet-to-magenta gradient (`linear-gradient(135deg,#5b21b6,#7c3aed 46%,#a21caf)`), white text, accent glow, and a diagonal sheen that sweeps on hover.
- **Hover / Focus:** background position shifts, 1px lift, violet focus ring at 50% opacity.
- **Secondary:** violet-50 fill with violet-100 border.
- **Outline:** translucent white with a lavender border; solid white on hover.
- **Ghost:** transparent with a violet-50 hover wash.

### Badges
- **Style:** pill, 11px medium text, 2px × 10px padding.
- **Default:** the primary gradient with white text.
- **Tones:** violet-50 secondary, emerald-50 success, amber-50 warning, rose-50 danger.

### Cards / Containers
- **Corner Style:** 18px radius.
- **Background:** translucent white gradient over the aurora.
- **Shadow Strategy:** ambient at rest, lift on hover.
- **Border:** 1px lavender hairline plus a 1px white top highlight.
- **Internal Padding:** 20px.

### Inputs / Fields
- **Style:** 12px radius, translucent white, 1px lavender border, inset shadow.
- **Focus:** violet border with a 4px violet-500/15 ring.
- **Disabled:** 50% opacity; locked evaluation fields stay readable.

### Navigation
- **Style:** a glass pill rail in the header; 12.5px medium labels with 16px icons.
- **Active:** the primary gradient pill with white text.
- **Overflow:** a glass dropdown for items beyond the first five.
- **Mobile:** a glass drawer with a 2-column grid and the user chip at the top.

### Signature Components
- **Chrome Orb:** a layered radial/conic gradient sphere with a rotating sheen and inset highlight. Used once per hero and in the brand mark; never repeated as a bullet.
- **Soft Icon Chip:** a 12px-radius violet or magenta tint with a colored lucide icon. Used for KPI cells, directory links, action tiles, and empty states; it keeps the page quiet while the primary gradient carries the accent.
- **Instrument Panel:** a single glass panel divided into 2–4 stat cells by 1px gaps. Replaces the row of identical KPI cards.
- **Gradient Ribbon:** a 2px animated spectrum line at the top of the shell and as a progress fill.

## Do's and Don'ts

### Do:
- **Do** keep the page ground white or lavender-white and let the aurora stay below 20% opacity.
- **Do** reserve the full iridescent gradient for primary actions, active navigation, progress fills, and the orb. Icon tiles stay soft violet/magenta chips.
- **Do** use 13px body text and 11px labels; let whitespace carry hierarchy.
- **Do** use the instrument panel for KPI rows instead of four identical cards.
- **Do** keep the chrome orb to one instance per hero.
- **Do** use an opaque white surface for modals; the full-screen overlay carries the blur so the page behind never bleeds through.
- **Do** respect `prefers-reduced-motion`; the aurora, ribbon, and orb stop.

### Don't:
- **Don't** flood a card, table, or body region with the gradient.
- **Don't** put white text on the magenta or sunset end of the spectrum at small sizes; use the darker violet end for text-bearing surfaces.
- **Don't** nest bordered cards inside cards; use a tinted inset or a divider list instead.
- **Don't** use gradient text for body copy or labels; it is reserved for the brand wordmark and one hero phrase.
- **Don't** add a second display face or a decorative icon font; lucide is the only icon system.
- **Don't** use hard offset shadows or heavy borders; depth is ambient and violet-tinted.
