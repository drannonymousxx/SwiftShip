# Original UI / UX specification

## Visual language
Build a distinct professional operations console, not a copy of Linear, Stripe, Vercel, or any proprietary interface. No marketing hero, stock imagery, glassmorphism, excessive motion or filler labels. Original SwiftShip wordmark and simple logistics icon; light neutral canvas (#F6F7F9), white surfaces, deep green #142C25, muted green #426B58, warning amber #B7791F, critical red #B42318, text #17212B. Validate contrast rather than assuming palette passes. Geist Sans or existing self-hosted font; tabular numerals/Geist Mono for IDs, money. Use 8px spacing rhythm, clear borders, restrained shadows. Mobile widths down to 375px, desktop first for evaluator. Use real data visualizations; charts always have axes, dollars/classes and fallback table. All examples in planning are illustrations, not live values.

## Layout
- Sidebar: Overview, Exceptions, Data health, Quarantine, optional Carriers/Disputes/Audit; settings rules section. Collapsible responsive nav. Clear current route.
- Header: workspace name, synthetic demo label, as-of timestamp, session reset only if explicitly implemented with confirmation. No inert profile/avatar controls.
- Overview: compact top 4 KPI tiles, visible policy/data scope, horizontal chart for risk by type and carrier (or toggle); top 3 fixes ranked; exceptions table with filters visible and reset. Show portfolio summary and selected-filter context; explain global quarantine count and SLA denominator behavior. Never fake historical trends/percent change.
- Desktop exception detail: 3 aligned ERP, Tracking, Billing columns. Each panel shows specific source IDs/timestamps, original/normalized view; tracking chronology timeline, invoice/contract comparison, missing evidence states. Under panels show calculation and grounding links; actions only if implemented. On narrow screens stack in same order, no clipped horizontal layout.
- Data health: grouped by source, counts and batch history, precise validation/duplicate outcomes including schema alias mapping. Make replay baseline proof discoverable. No claim of live external carrier connection: simulated feeds only.
- Quarantine: table exact error codes and human reason, raw payload preview, source/batch; optional edit and replay with validation and preserved original. Failed edit shows actual validator error and no false success.
- Dispute/audit: state, amount at risk vs recovered, actor/session, reason, timestamps, before/after. Confirmation for consequential state changes; no "sent" if only prepared.

## Interaction details
| Control | Behavior |
|---|---|
| Carrier/tier/type filters | Query scoped SQL, persist in route/search state if useful, show selected scope |
| Exception row | Keyboard selectable link/buttons; detail route/panel; deep link scoped |
| Copy email | Copy full deterministic template, visible clipboard feedback only on success |
| Replay baseline | Show actual same-batch counts and no normalized duplicates |
| Simulate dirty feed (S2) | Bounded controlled scenario, pending state, actual batch outcome; no arbitrary external feed |
| Quarantine replay (S1) | Validate, pending, success/failure, corrected record evidence and refreshed totals |
| Actions (S3) | Appropriate enabled transitions, reason field, actual commit result, audit timeline |

Loading skeletons preserve layout; empty query explains no matching records and reset; DB error shows actionable retry without fake data; no data denominator displays — or N/A; missing ERP/contract displays "Unavailable (unmatched order)" rather than 0. Focus rings, semantic table headers, accessible chart descriptions, visible labels, status not color alone, accessible dialogs with focus restore, no dropdown dead ends.

## Review at 1440, 1024, 768 and 375 widths
No clipped IDs/actions, no hidden KPI, no horizontal overflow except explicit scrollable data tables, side-by-side evidence on desktop, touch targets, text contrast. Browser tests and screenshots on actual deployed/local data are required. Optional motion only after functionality.

## Phase 00 design foundation

The shell in Phase 00 uses existing SwiftShip colors and self-hosted Geist. The interface starts inside the operations task and states that its data connection is pending. For P05, apply Taste for original direction and browser review, UI/UX Pro Max for density and accessibility, Awesome Claude Design for pattern research, and Design Motion Principles for restraint and reduced motion. Keep the original operations-console brief above, including Lucide and actual SQL-backed data. Use the shadcn-compatible theme primitives and test at the specified four widths.
