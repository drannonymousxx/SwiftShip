# Phase 07 completion report

**Verdict: PASS for S1, S2 and S3 technical acceptance.** The applicant-authored Part D handover and submission remain open.

## Starting state and release

| Item | Verified value |
|---|---|
| Local starting checkpoint | `b5725d07727085ad99f450b50178b5057e55310d` |
| Public starting revision | `5f2fd0e17351dd7fc2fb136bb680517c3d20affc` |
| Development branch and tested implementation | `phase/07-operational-workflows` at `798b930a84af98934f2b3e0c89d75080ee7a4824` |
| Hosted acceptance revision | `0b37f492d5c88bc95e80625c047e9f6adebaa237` |
| Tested Vercel deployment | `dpl_GFi5cHFEKGx9iDTPpGUtfBixWrbu` on the [public dashboard](https://swiftship-flax.vercel.app/overview) |
| Existing database | Supabase PostgreSQL 17.12, private SwiftShip schema |

Reviewed the three-page AntBox PDF, canonical AGENTS.md, numbered engineering pack, Phase 06 report and structured SQL evidence, Phase 07 handoff, runtime security and API contracts, ingestion parser and service, reconciliation storage, and migration sequence. Consulted Taste Frontend, UI/UX Pro Max, Awesome Claude Design, Design Motion Principles, React component and defensive security review guidance. UI/UX research focused on labeled inputs, error feedback and keeping draft values when validation fails.

Released with a fast-forward on the existing GitHub repository. The hero, typography, motion, dashboard layout, baseline fixtures, financial policy and prior migrations retain their Phase 06 files. Data Health and exception investigation contain the new controls. No new dependencies or paid infrastructure were added.

## S1 — Correction and replay

A hosted test reopened `SS-BAD-CARRIER`, reviewed the original payload, and validated `ALDER LINE` as invalid. Validation alone created no attempt. Submitting the invalid correction recorded a rejected attempt with `UNSUPPORTED_VALUE` on `carrier` and kept 11 items open. Replaying with `ALDER_LINE` inserted one ERP order and reduced open quarantine to 10. Concurrent requests with the same replay key returned one accepted result and one idempotent replay. A changed correction under that same key returned HTTP 409.

| Outcome | Hosted attempt ID | Evidence |
|---|---|---|
| Rejected | `4967bdb1-2c13-4dc0-92b6-b1db22219948` | Exact carrier failure retained |
| Accepted | `738c1553-a562-4152-bc8a-7c4938c5fe28` | New raw record `55cfd6b0-c8a4-4731-95c7-e8eb294027be` |

PostgreSQL confirmed both replacement records refer to the same original raw row and that its SHA-256 is `93dda405b69a6efa16b0998f919f3682b64ab5bef5c184755901929a5571627a`. An independent session received HTTP 404 for the repair and corrected-source lookup.

## S2 — Dirty-feed simulation

Hosted batch `43025d50-9fc3-436f-b90c-075a3d3bb712` received six occurrences and accepted three. One was an exact duplicate and two were quarantined, including one conflicting duplicate. PostgreSQL identified the duplicate and conflicting instances of `TRK-0002-01`, a malformed tracking row, the new orphan tracking row and a delivered tracking event for a new ERP order. The accepted ERP record recorded one `promisedWindowEnd` → `promised_end` alias. The UI displayed batch counts, SQL exposure before and after, and links to newly active exceptions.

The same simulation key returned the previously stored result. A new key creates a distinct bounded set of synthetic IDs. The hosted test retained the expected open-quarantine total of 12 after repair plus simulation.

## S3 — Audited operations

Hosted exception `0c760419-d20a-48ca-b092-d4958e6a6854` recorded these scoped steps:

| UTC timestamp | Before → after | Audit ID |
|---|---|---|
| 17:34:46.633418 | OPEN → DISPUTE_APPROVED | `2fa21de2-346a-447d-93d2-4927a05eaf9a` |
| 17:34:49.418854 | DISPUTE_APPROVED → ESCALATED | `3f202a92-88c2-4b59-84fe-7961f71907c2` |
| 17:34:50.738829 | ESCALATED → RESOLVED | `b280cd9a-ce3f-4a4a-b3e5-caf07fb0015e` |

All rows retain the submitted reason, actor session, timestamp and before/after state. Two approvals from the same stale state produced one commit and one HTTP 409. Retrying the successful key reused its audit row. The test confirmed RESOLVED is terminal, another session could not act on the same exception and the audit history survived browser reload. SQL exposure remained $26,251.20 through the action sequence. Confirmed settlement remains a separate concern.

## Financial and migration evidence

| Snapshot | Exact exposure | Open quarantine |
|---|---:|---:|
| Untouched hosted session | $26,101.57 | 11 |
| Rejected repair | $26,101.57 | 11 |
| Accepted repair | $26,221.20 | 10 |
| After simulation and its identical replay | $26,251.20 | 12 |
| After all three actions | $26,251.20 | 12 |

The repaired Standard order created $119.63 of modeled SLA penalty under `SLA_TIER_BPS`. The simulation added two $15.00 modeled handling items under `CONFLICT_RESERVE`. One came from the orphan reference, the other from the conflicting duplicate on SS-0002. The independent Decimal verifier matched all 108 hosted items and type, carrier and tier partitions in a separate session with no workflow mutations. That session retained a 23.81% breach rate (30 of 126) and $9,190.04 in overcharges.

The migration `20261230221000_swiftship_operational_workflows.sql` was applied locally before hosting. Hosted PostgreSQL applied one new migration and verified nine existing checksums. The second run applied zero and verified all ten checksums. The original app still returned the expected anonymous session-required response between migration and redeployment. The runtime role could execute the scoped action function and could not directly update exception status, write audit rows or overwrite raw evidence in the disposition check. [Structured hosted evidence](phase-07-hosted.json)

## Commands and results

Machine-local evidence paths are relative to the Phase 07 evidence directory. On hosted browser commands, `SWIFTSHIP_PUBLIC_URL` is the existing canonical HTTPS origin. Local browser commands used the exact verified NTFS source copy and disposable PostgreSQL.

| Command | Exit | Observed result | Evidence |
|---|---:|---|---|
| `npm.cmd ci` | 0 | Dependency lock installed on NTFS, existing audit advisory reported | install.log |
| `node scripts/db.mjs migrate` | 0 | Ten migrations applied on disposable PostgreSQL 17.12. Second run checked all ten | final-local-migrate.log |
| `node scripts/db.mjs policy` | 0 | Synthetic policy initialized | Final local runner output |
| `npm.cmd run test:fixtures` | 0 | 9 passed | fixtures.log |
| `npm.cmd run test:integration` | 0 | 11 passed | integration.log |
| `npm.cmd run test:ingestion` | 0 | 6 passed | ingestion.log |
| `npm.cmd run test:finance` | 0 | 2 passed | finance.log |
| `npm.cmd run test:communications` | 0 | 2 passed | communications.log |
| `npm.cmd test` | 0 | 9 passed after preserving the existing action contract and adding the workflow request check | unit-retry.log |
| `npm.cmd run typecheck` | 0 | Strict type check and route types | final-typecheck.log |
| `npm.cmd run lint -- --max-warnings=0` | 0 | Zero warnings | final-lint.log |
| `npm.cmd run build` | 0 | Exact final production build | final-build-retry.log |
| `npm.cmd run test:ingestion:api -- --output "$root/regression-api"` | 0 | 3 passed | regression-api.log |
| `npm.cmd run test:e2e -- --workers=1 --output "$root/regression-browser"` | 0 | 7 passed | regression-browser.log |
| `npm.cmd exec -- playwright test --config playwright.workflows.config.ts --output "$root/final-local"` | 1 | Browser lost the local database during restart. The API later passed | final-local.log |
| `npm.cmd exec -- playwright test --config playwright.workflows.config.ts --output "$root/final-local-retry"` | 0 | 2 passed after local recovery and fresh test DB | final-local-retry.log |
| `node --env-file=.env.phase06.local scripts/db.mjs migrate` | 0 | One hosted migration applied and nine verified. Replay checked all ten | hosted-migrate.log, hosted-migrate-replay.log |
| `git push origin HEAD:refs/heads/main` | 0 | Fast-forwarded to the tested Phase 07 application revision | hosted-push.log |
| `npm.cmd exec -- playwright test --config playwright.workflows.config.ts --output "$root/hosted-workflows"` | 0 | 2 hosted tests passed, including three anonymous sessions | hosted-workflows.log |
| `python -B "$root/verify_workflow_sql.py" hosted $proof.FullName` | 0 | Verified SQL provenance, before/after ledger effects and three audit rows | hosted-workflow-sql.json |
| `npm.cmd run verify:finance -- "$root/hosted-fresh-baseline.json"` | 0 | Matched 108 hosted items and exact total | hosted-baseline-decimal.log |
| `node "$root/verify-release.mjs"` | 0 | Fresh baseline, 375 px reduced motion, Enter activation and visible keyboard focus | hosted-keyboard.json |
| `node "$root/verify-hosted-assets.mjs"` | 0 | 4 HTML routes and 19 client scripts, zero credential-pattern matches | hosted-credential-scan.json |
| `git diff --cached --check` | 0 | Staged whitespace check | Git |

## Gate matrix

| Objective | Function | PostgreSQL | API | Browser | Isolation | Regression | Hosted | Provenance |
|---|---|---|---|---|---|---|---|---|
| S1 | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| S2 | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| S3 | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |

| Test ID | Result | Observed proof |
|---|---|---|
| T32 | PASS | Hosted rejected and accepted correction with same immutable original |
| T33 | PASS | Concurrent same-key replay returned one accepted result and a repeat without more rows |
| T34 | PASS | Persisted alias, exact duplicate, conflict, malformed row, valid orphan and accepted new IDs |
| T35 | PASS | Browser refreshed batch counts and SQL exposure. Identical simulation replay returned same result |
| T36 | PASS | Three guarded actions and three committed audit rows with reasons |
| T37 | PASS | Rejected stale concurrent action and cross-session mutation. Same-key audit replay stable |
| T38 | PASS | Audit survived refresh and status transitions left verified ledger cents unchanged |

## Browser and walkthrough evidence

Hosted Chrome captured `replay-history.png`, `simulation.png`, `action-history.png` and `action-history-mobile.png` under `hosted-workflows/`. The 375 px browser check found no page overflow, and the keyboard check used Enter to open quarantine and Tab to reach the visible-focus correction input. The fresh dashboard displayed its four baseline KPIs in 6.361 seconds on that run.

For a product walkthrough, the applicant can open a fresh baseline, inspect SS-BAD-CARRIER, show the retained failed attempt and accepted edit, run the dirty feed and drill into the resulting cases, then show the three saved transitions and unchanged exposure. The public facts for those steps are available in the structured evidence. The video and Part D handover remain the applicant's work.

## Risks and Phase 08

- Demo sessions expire after 24 hours. Simulation permits five runs per scope in addition to the shared mutation and bootstrap limits.
- The developer install audit reported an existing moderate csv-parse advisory. The SwiftShip parser reads arrays and leaves the affected column-object options disabled. The lockfile was preserved. [GitHub advisory](https://github.com/advisories/GHSA-8cw4-87c7-c6xx)
- Technical handoff is ready for independent QA. Part D, the applicant recording if claimed, and the submission receipt remain open. [Phase 08 QA handoff](../phase-08-handoff.md)
