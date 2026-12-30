# AGENTS.md — SwiftShip Control Tower

## Mission and authority
Build an auditable, customer-ready synthetic logistics reconciliation product for AntBox's FDE assignment. Read the supplied assignment PDF and planning docs before edits. Authority order is assignment PDF, project-owner instructions, this file, approved engineering contracts and financial policies, then remaining plans. Assignment rules override convenience. Never claim scores, perfect accuracy or deployment without evidence. Mark uncertainties plainly.

## Mandatory constraints
- Public GitHub repo and deployed site, usable without evaluator login, API keys, or local setup.
- Dataset minimums: 50+ orders, 150+ tracking events, 50+ invoices. Four required fault families; exact replays are idempotent; unreadable records are quarantined with exact reasons.
- Raise all four exception categories; money and rankings computed in **SQL** (or independent Python verifier), never JS/LLM estimates. All amounts, denominators, as-of timestamps, assumptions and rounding must be traceable.
- Show total at risk, SLA breach rate, overcharges found, quarantine count; carrier/tier/type filters; selectable exception with ERP/tracking/invoice evidence side by side. Missing evidence must be explicitly labelled.
- Top three exceptions have exact source-grounded diagnoses; two ready-to-send templates (carrier dispute and customer update). No invented recipients, amounts, root causes or promises. No automatic sending.
- **Do not write, rewrite, or submit CUSTOMER_HANDOVER.md.** User writes it personally; supply facts, query output and prompts/checklists only.
- Finish all must-haves before stretch development. Stretch total capped at 30; planned targets are replay editor, dirty-feed simulation including renamed ERP column, audit-backed actions, and optional walkthrough. LLM stretch deferred; if later approved, use grounding validation and template fallback.

## Engineering rules
Use one Next.js TypeScript app, PostgreSQL/Supabase backend, server-side SQL RPC/queries, Zod validation and server-only secrets. Pin dependencies and lockfile; use repository scripts. Do not introduce a separately hosted Python backend, auth wall, advanced infrastructure, or unapproved dependency. Avoid copied proprietary UI; create a visually distinct system. Use no copyrighted/real customer PII.

All amounts stored as integer USD cents or exact PostgreSQL numeric; conversion and finance logic exclusively SQL. Never use floating point for monetary authority. UI formats server values without recomputing them. Stable analysis clock; preserve original raw data and source timestamps with provenance. Each fact has a source row. Ingestion transaction/unique keys guarantee replay safety; conflicting duplicate payloads are not silently overwritten. Reconciliation is repeatable without duplicate exceptions or lost user action history.

Demo sessions: actor scoped by a server-created unguessable token; session cookie Secure/HttpOnly/SameSite with local-dev exception for Secure. Attach session scope on **all** reads/writes, including ID selectors, joins and actions; validate scope server-side; no public service-role key. Restrict API input size, mutation abuse, and supported source types; do not expose raw secrets. No arbitrary SQL or executable input. Treat records as untrusted text. Never execute strings from data. Verify cross-session isolation.

## Coordination
- Primary integrator owns main, contract decisions, migrations ordering, integration/release.
- Workers use isolated worktrees/branches and explicit file ownership. No force-push, reset --hard, destructive migration, mass refactor, production seed or secrets sharing.
- Schema/API changes need lead approval and updated docs/test fixtures before dependent work.
- Read current status and evidence logs before editing; avoid concurrent edits to shared files.
- Each commit is scoped, descriptive, and testable. Rebase/merge through lead. No generated build caches, .env, real credentials, or unrelated binaries committed.
- Before implementing, explain planned files, tests and acceptance IDs. If blocked, stop and report exact issue, not workaround claims.

## Completion report (required every phase)
Return:
1. Phase / branch / commit SHA; scope and files changed.
2. Assignment IDs implemented; precise observed result.
3. Commands run verbatim, exit codes, test counts, actual output/evidence file paths.
4. SQL/database queries and totals where relevant; compare baseline vs replay.
5. Known limitations, assumptions, unresolved defects, security concerns.
6. PASS/PARTIAL/FAIL/BLOCKED per gate; next action and owner.
7. Handoff note for next agent (contract changes, tests to run, no unstated requirements).

Unrun = NOT RUN. Failed = FAILED. No mock rows/pseudo screenshots or seeded test expectations presented as verified production state. Use ANTI_ICE_LOG.md and STATUS_TRACKER.md; timestamp records in IST or ISO-8601 with offset. Keep logs append-only except factual corrections referenced explicitly.

## Code quality and testing
Strict TS, safe boundary types, schema validation, parameterized inputs, transaction semantics, accessible responsive UI, useful loading/empty/error states. Keep pure business logic and SQL functions independently testable. Use reproducible fixtures; test real database integration as well as unit tests. No weakening/removing failing tests to pass. Use meaningful LOC, not target-padding. Report test/integration outcomes accurately.

# Finance product design

Apply these instructions to the public website, dashboard, and other user-facing work in every implementation phase.

- At the start of a UI phase, read the installed `design-taste-frontend` and `ui-ux-pro-max` skills. Define the audience, the decision or action each screen supports, and the visual hierarchy before implementation. Use UI/UX Pro Max to research patterns for the actual product and stack.
- Consult the installed Awesome Claude Design reference catalog for specific patterns when they help. Develop an original visual direction. Record approved typography, color, spacing, density, chart grammar, and component decisions in the project's design system, and reuse them across phases.
- Use `design-motion-principles` when implementing or auditing motion. Use motion for feedback and orientation, keep frequent workflows fast, and honor reduced-motion preferences.
- Give the dashboard readable tables and restrained charts. Use tabular numerals and consistent alignment for comparable values. Show units, currency, date range, freshness, and definitions wherever they affect interpretation. Distinguish missing, stale, and zero values. Pair color with labels or other cues and show loading, empty, error, and partial-data states.
- Give the website a clear hierarchy, specific copy, and product visuals tied to real workflows. Avoid filler badges, interchangeable marketing copy, decorative gradients, and repetitive card grids. Use visual variety where it serves the content.
- Before closing a UI phase, review the rendered result in a browser at desktop and narrow widths. Exercise the main workflow with representative data and verify keyboard navigation, visible focus, contrast, reduced motion, and the relevant data states. Record what was verified and any gaps.
