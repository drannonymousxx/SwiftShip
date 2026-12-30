# SwiftShip Control Tower — Start here

For the current product and setup, see the [README](README.md). The [customer handover](swiftshift_customerhandover.md) covers the proposed operating plan.

**AntBox FDE Intern Take-Home | KIIT 2028 Batch**  
**Deadline:** 31 December 2026, 12:00 PM IST. Submit before 10:30 AM IST if possible.  
**Target:** all 70 mandatory marks + up to 30 stretch marks. No score or shortlist is guaranteed.

## What this pack is
A repository-ready engineering control pack for Codex and Antigravity. It defines the product, source-of-truth rules, phase gates, interfaces, agent tasks, tests, and release evidence. It is a plan, not an implementation or evidence of passing tests. The assignment PDF takes precedence over this pack; proposed synthetic policies are not supplied AntBox rules.

## Frozen product and stack
**SwiftShip Control Tower** is a revenue assurance and operations workspace for SwiftShip Logistics. The evaluator opens a public dashboard without login, sees computed financial exposure, filters exceptions, investigates ERP/tracking/billing evidence, and can operate the quarantine and dispute workflows.

- Next.js App Router, TypeScript, React, Tailwind, shadcn/ui, Lucide, Recharts, TanStack Table.
- Supabase PostgreSQL; SQL is the sole authority for every dollar and financial aggregation.
- Zod + CSV parsing for input, Next.js server-only route handlers for operations, deterministic templates for diagnosis/email.
- Vitest, database SQL/integration tests, Playwright, GitHub Actions; Vercel deployment. No separate deployed Python service, no required LLM/API key, no paid services by design (subject to provider quotas).
- Synthetic self-contained data; demo-session isolation with persistent PostgreSQL records. No real customer data or automatic email sending.

## Your first 15 minutes
1. Create a fresh Git repository (e.g. `swiftship-control-tower`) in your local machine. Keep the assignment PDF available to agents locally; do not publish it unless you have permission.
2. Put this pack's Markdown documents in the repository: keep `AGENTS.md` at root; put the numbered files and `STATUS_TRACKER.md`, `ANTI_ICE_LOG.md` under `docs/planning/` (or keep all at root while bootstrapping). Do not confuse planning files with implemented features.
3. Give the primary Codex session the entire pack and the original PDF. Start only the Phase 00 prompt in `07_AGENT_PROMPTS.md`.
4. Do not launch parallel writers until the primary integrator commits interfaces, migrations plan and ownership. Use separate branches/worktrees, preferably one terminal per worker.
5. Run mandatory phases first. Do not add stretch functionality until the mandatory application, deployment, and your personally written handover have been validated.
6. You personally write `CUSTOMER_HANDOVER.md` from verified evidence. Use `12_HUMAN_HANDOVER_WORKSHEET.md` as a question/checklist only; agents must not draft the submitted handover.

## Read order
| File | Use |
|---|---|
| AGENTS.md | Binding instructions for every coding agent |
| 01_ASSIGNMENT_TRACEABILITY.md | Exact rubric and verifiable acceptance mapping |
| 02_PRODUCT_SPEC.md | Product scope, journeys, views and definition of done |
| 03_ARCHITECTURE_CONTRACTS.md | Stable module/API/session/SQL boundaries |
| 04_DATA_MODEL_AND_SEED.md | Schema, ingestion cases, seed targets and data provenance |
| 05_FINANCIAL_RULES.md | Proposed policies, formulas and no double counting |
| 06_PHASE_PLAN.md | Ordered phase gates, critical path and timeboxes |
| 07_AGENT_PROMPTS.md | Copy-paste implementation/QA prompts |
| 08_UI_UX_SPEC.md | Original visual system and interaction requirements |
| 09_TEST_ACCEPTANCE_MATRIX.md | Test requirements and release evidence |
| ANTI_ICE_LOG.md | Anti-invented-completion/evidence ledger template |
| STATUS_TRACKER.md | Phase progress and rubric status; all initially pending |
| 11_DEPLOYMENT_SUBMISSION.md | Local setup, hosted acceptance, release/submission |
| 12_HUMAN_HANDOVER_WORKSHEET.md | Your personal handover prompts and evidence requirements |
| 13_INTERVIEW_WALKTHROUGH.md | 2–3 min demo and live-debug rehearsal |
| 14_REPO_STRUCTURE_CODE_BUDGET.md | Repository tree, ownership and LOC guidance |

## Stop conditions
No fake figures, fake screenshots, fabricated test counts, claimed recovery without evidence, unapproved contract assumptions, secrets in commits, or copied proprietary UI. If a gate fails, record FAILED/BLOCKED and fix it before claiming progress. If time is tight, cut optional UI polish and stretch work, never mandatory requirements.

## Source
AntBox_Forward_Deployed_Engineer_Assignment.pdf, 3 pages, supplied by user. Page 1 rules and submission, page 2 Parts A/B, page 3 Parts C/D, live dashboard and stretch objectives.
