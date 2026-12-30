# Phase 09 — release readiness and applicant checklist

**Verdict: PARTIAL.** The published technical product passed this release recheck. Part D and actual form submission remain applicant-owned.

## Verified release, 31 December 2026 (IST)

- Public main: `bb68f923838aaf3bfc8c0526c3588382066657da`.
- Vercel: `dpl_By6AeDtgVriayQ472XybXrzqGdTJ`, Ready / Production (Current), canonical alias verified.
- [Public GitHub](https://github.com/drannonymousxx/FDEfinance) and [direct dashboard](https://swiftship-flax.vercel.app/overview) both returned HTTP 200 in a new unauthenticated Chrome context. The repository showed Public. The four KPIs rendered in 7,607 ms; refresh retained the session.
- [Foundation checks](https://github.com/drannonymousxx/FDEfinance/actions/runs/52814388166) completed successfully for that exact SHA.
- Public package manifest and lockfile pin csv-parse 7.0.3. Current npm audit returned zero vulnerabilities.
- Read-only hosted PostgreSQL 17.12 check returned ten matching migration hashes, 18 application tables, 14 with RLS and restricted runtime role flags. The admin pooler connection used verified TLS. No schema or policy changes.
- Fresh hosted SQL returned 941 raw occurrences, 927 accepted, 3 exact repeats, 11 quarantine occurrences and 108 active financial impacts. Independent Decimal matched all 108 items and type/carrier/tier partitions at 2,610,157 cents.
- Mandatory tower browser regression passed (55.5 s): filters, evidence comparisons, diagnosis, both drafts, Data Health, replay, quarantine, responsive behavior and error retry.
- Hosted evaluator browser workflow passed (42.0 s): rejected then accepted correction, renamed ERP field in actual simulation, all three audit-backed transitions and persistence after reload.
- No application source, dependency, migration, policy or design change. The previously measured chart-axis text contrast of 3.06:1 remains a non-blocking quality finding (T30 partial).
- README has 31 valid relative links and all documented npm run scripts exist. Public links and synthetic data description are accurate. Historical language in README and the linked deployment runbook's nine-migration expectation predate the tenth migration; current evidence explicitly verifies ten. Treat the older planning sections as historical.
- CUSTOMER_HANDOVER.md is absent locally and returns 404 at the exact public SHA. No video URL was supplied or linked. No submission performed.

## Mandatory and stretch gates

| Requirement | Gate |
|---|---|
| A1–A4 / safe ingestion | PASS (prior verified integration evidence and current original batch accounting) |
| B1–B6 / reconciliation | PASS (current SQL and independent Decimal) |
| C1–C3 / diagnoses and drafts | PASS (current browser and prior grounding verification) |
| L1–L4 / public dashboard | PASS (fresh browser and workflow regression) |
| D1–D5 / applicant handover | NOT COMPLETE |
| S1 / correction and replay | PASS |
| S2 / dirty-feed simulation | PASS |
| S3 / operational actions | PASS |
| S4 / optional 2–3 minute recording | NOT RUN |
| S5 / optional LLM | DEFERRED |
| R1 / public links | PASS |
| R2 / submission receipt | NOT COMPLETE |

## Source-fact reference for personal authorship

The tables below are data and review aids. The applicant must write their own handover, proposed operating plan, targets, owners and instructions.

Analysis: synthetic snapshot, 2026-11-30 through 2026-12-30 00:00 UTC, policy swiftship-demo-v1.

| Evidence | Actual |
|---|---:|
| Total modeled and disputable exposure | USD 26,101.57 |
| Billing overcharges | USD 9,190.04 |
| SLA breach rate | 30 / 126 = 23.81% |
| Open quarantine | 11 |
| Accepted ERP / tracking / billing | 128 / 642 / 157 |
| Raw occurrences / accepted / exact duplicates / quarantined | 941 / 927 / 3 / 11 |

| Exception type | USD |
|---|---:|
| SLA breaches | 15,286.53 |
| Billing overcharges | 9,190.04 |
| Stalled shipments | 225.00 |
| Orphan and conflict | 1,400.00 |

| Financial classification | USD |
|---|---:|
| Modeled contractual penalties | 15,286.53 |
| Disputable charges (all categories) | 10,530.04 |
| Modeled operating costs | 285.00 |

| Highest-ranked recovery fix | USD |
|---|---:|
| Enterprise SLA compliance | 10,251.19 |
| Contract billing discrepancies | 5,982.61 |
| Standard SLA compliance | 5,035.34 |

| Highest-ranked individual exception | USD |
|---|---:|
| SS-0006 | 4,355.02 |
| SS-0002 | 3,925.01 |
| SS-0013 | 1,398.02 |

These are modeled exposure and potential disputable charges within a synthetic 30-day dataset. The assignment scenario's USD 18,000 estimated monthly loss is not verified measured cash loss. There is no confirmed real-world recovery or settlement. The top fix groups and top individual exceptions are separate rankings.

[Detailed financial and diagnosis facts](../../docs/evidence/phase-08-hosted.json) · [Financial rules](../../05_FINANCIAL_RULES.md) · [Handover worksheet](../../12_HUMAN_HANDOVER_WORKSHEET.md)

## Applicant handover acceptance checklist

- [ ] Personally authored CUSTOMER_HANDOVER.md, in repository root, 1–2 pages, clear Markdown, appropriate for a VP of Operations.
- [ ] Diagnosis of largest loss drivers, supported by actual SQL evidence, with a realistic monthly recovery opportunity and explicit synthetic assumptions.
- [ ] Day 1 capabilities and actions; clear Weeks 2–4 plan with required SwiftShip IT/ERP access, owners and checkpoints.
- [ ] Carrier-feed outage runbook with trigger, action, owner/escalation, safe replay and confirmation.
- [ ] Quarantine pileup runbook with trigger, error inspection, safe correction/replay, escalation and reconciliation checks.
- [ ] Measurable 30-day financial recovery KPIs with definitions, owners, baselines/targets, and settlement evidence for confirmed cash.
- [ ] No invented customer identities, contractual rates or promises; no claim that modeled exposure has already been recovered.
- [ ] Personal interview rehearsal of a broken source record through correction and replay.

After the applicant supplies the file, review its presence, length, Markdown rendering, fact consistency and rubric coverage. Report omissions without replacing prose.

## Optional walkthrough outline (2 minutes 45 seconds)

| Time | Demonstration |
|---|---|
| 0:00–0:20 | Open the public dashboard. Identify the synthetic ERP, tracking and billing workflow. |
| 0:20–0:45 | Show the four baseline KPIs, filters and SQL-ranked recovery fixes. |
| 0:45–1:10 | Open SS-0006, compare the three source panels and grounded diagnosis; show the customer or carrier draft where applicable. |
| 1:10–1:40 | Data Health: inspect SS-BAD-CARRIER and its original error. Validate ALDER_LINE and replay. Verify accepted state and original evidence. |
| 1:40–2:05 | Simulate Dirty Feed. Show actual batch counts and renamed ERP column. Check updated exposure. |
| 2:05–2:30 | Open appropriate billing exception, approve, escalate and resolve with reasons. Refresh and show persisted audit history. |
| 2:30–2:45 | Explain in your own words the personal handover plan, synthetic limitation and how Finance would confirm recovery. |

Use a fresh browser session; read observed values on screen. The previously verified sequence creates USD 119.63 modeled SLA impact and USD 30.00 handling exposure. Actions leave exposure unchanged. Do not claim a video until it is actually recorded, accessible and linked.

## Exact submission checklist from original brief (page 1)

Deadline: Thursday 31 December 2026 at 12:00 PM IST. The form closes at noon sharp.

- [x] Public repository: https://github.com/drannonymousxx/FDEfinance
- [x] Public live link: https://swiftship-flax.vercel.app/overview
- [x] Both open without login, with the current technical release verified.
- [ ] Personally write and include CUSTOMER_HANDOVER.md in the public repository; have it checked and verify it renders publicly.
- [ ] If claiming the optional video, record a real 2–3 minute walkthrough and provide its accessible URL for the README.
- [ ] Open the submission form linked in the original AntBox recruitment email. The PDF itself does not contain the form URL; the connected mailbox search found no AntBox email.
- [ ] Sign in with the KIIT email account and enter the one public GitHub link and one live link.
- [ ] Review and personally submit before 12:00 PM IST.
- [ ] Save the actual completion confirmation or receipt. Verification of technical readiness does not establish submission.

## Current command evidence

The private session evidence directory is phase-09. It contains logs, screenshots and JSON from the current audit. No cookies or database passwords were written to those outputs.

| Command / operation | Exit | Observed evidence |
|---|---:|---|
| Original PDF extraction using pypdf | 0 | 3 pages, SHA-256 a8cdb1f49499e8f9008697ddccdb9b09894b05364da0e0fc0f4830086313e8eb |
| Unauthenticated GitHub API repository, main, package and Actions check; raw handover request | 0 | github-release.json; current exact SHA, CI success, CSV 7.0.3, handover HTTP 404 |
| `git diff --exit-code HEAD bb68f923838aaf3bfc8c0526c3588382066657da` (before local notes) | 0 | Identical source trees |
| `npx.cmd --yes vercel ls swiftship --environment production --meta githubCommitSha=bb68f923838aaf3bfc8c0526c3588382066657da --scope sonus-projects-d425357c` | 0 | vercel-revision.log, current Ready |
| `npx.cmd --yes vercel inspect https://swiftship-flax.vercel.app --scope sonus-projects-d425357c` | 0 | vercel-inspect.log, canonical alias and deployment ID |
| Read-only PostgreSQL comparison of swiftship_meta.migrations with SHA-256 of ten committed SQL files | 0 | hosted-db.json |
| `npm.cmd audit --json` | 0 | dependency-audit.json, zero vulnerabilities |
| `node "$root/verify-public-release.mjs"` | 0 | browser-release.log, fresh-browser.json, github-public.png, dashboard-fresh.png |
| Read-only scoped SQL export and `npm.cmd run verify:finance -- "$root/fresh-sql.json"` | 0 | fresh-sql.json, decimal.log, 108 exact ledger items |
| `npm.cmd run test:e2e -- --workers=1 --grep "anonymous dashboard" --output "$root/mandatory-ui"` | 0 | mandatory-ui.log, 1 passed |
| `npm.cmd exec -- playwright test --config playwright.workflows.config.ts evaluator.spec.ts --output "$root/stretch-ui"` | 0 | stretch-ui.log, 1 passed |
| README local links and documented npm run script inventory | 0 | 31 valid links, no missing scripts |

The first PowerShell public dependency probe parsed an already deserialized response and didn't handle the lockfile's blank property key. It was corrected using Invoke-WebRequest and ConvertFrom-Json -AsHashtable. The retry verified the actual public dependency and lockfile.

## Release recommendation

Keep the verified public code revision stable. The applicant handover and actual receipt are the outstanding mandatory deliverables. No optional implementation or design change is required for submission preparation.
