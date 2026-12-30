# Phase plan and critical path

Timeboxes are proposed for the remaining <24h; adjust to actual current time in IST. Hard deadline 31 Dec 2026 12:00 PM IST; internal submission target 10:30 AM. Preserve rest and review time. If delayed, remove optional pages/polish/stretch, not must-haves. No fixed LOC quota is a grading requirement.

## Phase gates
| Phase | Outcome and rubric IDs | Target time | Owner | Blocking dependencies / exit |
|---|---|---|---|---|
| P00 | Repo + strict stack + locked contracts, decision record, task ownership | 30–45m | Codex 1 lead | Original PDF read, clean initial commit, scripts/interfaces agreed |
| P01 | Schema, SQL migrations, repeatable messy seed > minimum, manifest | 60–90m | Codex 2 data | P00; migrations clean, fixture counts/cases and checksums verified A1/A2 |
| P02 | Ingestion, raw retention, validation, idempotency, quarantine | 90m | Codex 2 | P01; replay and malformed/orphan evidence A3/A4 |
| P03 | All four SQL exception rules, impact ledger, KPI queries, top 3 fix and exception ranks | 120m | Codex 3 finance | P00 contracts then P01 schema; finish integration after P02; B1–B6 |
| P04 | Evidence DTOs, deterministic diagnoses + two communications | 45–60m | Codex 3 + lead | P03; exact source/amount checks C1–C3 |
| P05 | Mandatory dashboard, filters, evidence panels, data health, basic quarantine | 120–150m | Antigravity 1 UI | P00 UI contracts; stub fixtures explicitly labelled locally then wire after P02–04; L2–L4 |
| P06 | Integrate, real local DB QA, first public deployment; user writes handover | 60–90m + user writing | Lead + user | P01–05 all mandatory; L1 plus D1–D5; mandatory gates first |
| P07 | Stretch S1 replay editor, S2 dirty feed, S3 actions/audit; optional only | 90–150m | Antigravity 2 mainly | P06 mandatory passes; isolate feature branches; verify each separately |
| P08 | Independent QA, monetary and security audit, full regression, limited fixes | 60–90m | Antigravity 3 QA + lead | P06/P07; no score claims, evidence report, critical defects fixed |
| P09 | Customer video (S4), README + handover check, final release and submission | 90m | User + lead | Latest deployed commit, incognito URLs, submission confirmation |

Parallelize safely: UI can scaffold against approved contracts during backend work; finance can prepare SQL tests after schema freeze; data and finance must not edit the same migration files. All mandatory features, including public site and personally written handover, must work before stretch coding. If writing handover urgently blocks P07, record evidence and complete it first. The user owns its wording.

## Suggested wall-clock plan (IST, if starting about 14:00 on Dec 30)
- 14:00–14:45 P00.
- 14:45–18:45 P01/P02/P03/P04/P05 parallel, merge by dependency.
- 18:45–21:00 integration, public deployment, financial review, user-written handover (P06).
- 21:00–23:00 P07 stretch only once mandatory gates pass.
- 23:00–00:15 independent audit and fixes (P08).
- 00:15–07:00 rest; if blocked, preserve enough review time and cut stretches.
- 07:00–09:00 final tests, walkthrough, README/public links.
- 09:00–10:30 final hosted verification and submit.
- 10:30–12:00 emergency reserve only. Do not wait for noon.

If start time differs, recalculate; this is not a claim about actual time remaining.

## 6-account allocation
**Codex 1:** primary integrator/architect/release, only one merging main.  
**Codex 2:** data schema, seed, ingestion, quarantine pipeline.  
**Codex 3:** finance SQL, evidence, templates/tests; no schema edits without lead.  
**Antigravity 1:** frontend shared shell, mandatory product views, accessibility.  
**Antigravity 2:** stretch workflows after gate; use idle time to inspect design/test requirements without coding stretch early.  
**Antigravity 3:** independent inspector and evaluator-like browser testing, initially read-only; reports issues with reproduction, does not mass-rewrite.

Git workflow: create main baseline; one branch/worktree per owner; scoped commits; lead integrates P01→P02→P03→P04→P05. Workers report exact SHA and changed paths. Verify full suite after merge. No shared uncommitted worktree. Prefer sequential merges over concurrent migration writes.

## Gate statuses
PENDING, IN_PROGRESS, PASS, PARTIAL, FAIL, BLOCKED, NOT_RUN. A PASS needs observed command output/SQL/URL, commit and acceptance IDs. A failed gate blocks downstream release; document optional stretch skips honestly.
