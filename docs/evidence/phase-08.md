# Phase 08 — Independent release QA

**Verdict: PARTIAL — mandatory Part D awaits the applicant's personal handover.**

The independent audit began read-only against the production deployment available on 30 December 2026. All baseline and hosted operational observations in this report were reproduced from genuine synthetic demo inputs. Results refer to the identified revision; the final dependency-candidate checks are documented separately below.

## A. Starting state and method

The local Phase 07 integration revision was `72e9f21867cbb0340c388e232ad32ec1367d3377`. Public main was `2751f9a084823919375b3db422e3a2cbd785c496`, with an identical committed tree. The production alias pointed to Vercel deployment `dpl_GmCzTTj4s4aU5kyo4qgCCHVycGre`. The audit used the original three-page AntBox assignment, canonical AGENTS.md, the engineering and acceptance plans, financial rules, architecture and security contracts, and previous phase reports and structured evidence. The Phase 08 handoff informed the checks. The installed security-audit and browseros-neo instructions were inspected; the actual browser acceptance used the project Playwright suite against Chrome. Relevant UI, security and database conventions were checked against the source. Design Taste Frontend and Design Motion Principles accessibility instructions were consulted for keyboard, focus and reduced-motion checks. No dedicated PostgreSQL engineering skill was identified in the installed catalog; the approved schema/financial contracts and actual PostgreSQL catalog were used. The audit is bounded to release QA.

All local mutation and fault-injection tests used dedicated loopback PostgreSQL databases. Hosted tests used anonymous synthetic demo sessions created by the normal application. No live customer records, emails or payment operations were involved.

## B. Assignment coverage

| Requirement | Result | Evidence |
|---|---|---|
| A1–A4 / T01–T10 | PASS | Deterministic fixtures, real source parsing, transactional integration and HTTP tests; hosted accounting |
| B1–B6 / T11–T21 | PASS | PostgreSQL boundaries, SQL ranking, independent Decimal oracle |
| C1–C3 / T22–T24 | PASS | Actual hosted ranked diagnoses, exact detail values and drafts; mismatch tests |
| L1–L4 / T25–T29 | PASS | Live anonymous browser acceptance, scope denial and credential scans |
| T30 | PARTIAL | Responsive/keyboard/reduced-motion verified; chart-axis contrast finding QA-03 |
| T31 | PASS | PostgreSQL migrations, checks and actual production build |
| S1–S3 / T32–T38 | PASS | Real hosted correction, simulation and audited transitions |
| D1–D5 / T39 | NOT COMPLETE | Applicant-owned CUSTOMER_HANDOVER.md absent |
| S4 / T40 | NOT RUN | No verified applicant video |
| S5 | DEFERRED | LLM integration optional |
| R1 / T41 | PARTIAL | Public source and app available; applicant submission receipt unverified |
| I1 | PASS technical rehearsal | Independent malformed-record drill; applicant must personally explain implementation |

No marks are claimed.

## C. Ingestion

The local database, ingestion and production HTTP suites passed. They cover exact and conflicting duplicates, supported date and currency formats, out-of-order records, malformed file and row input, orphan retention, immutable source evidence, source accounting, concurrent replay and transactional rollback. The observed hosted baseline batch contained these outcomes.

| Source | Received | Accepted | Exact repeat | Quarantine (including conflict) |
|---|---:|---:|---:|---:|
| ERP | 132 | 128 | 1 | 3 |
| Tracking | 647 | 642 | 1 | 4 |
| Billing | 162 | 157 | 1 | 4 |
| Total | 941 | 927 | 3 | 11 |

A changed payload under the same event ID contributed one tracking quarantine. Actual SQL grouping by source/outcome and baseline batch confirms these rows. The hosted browser replay displayed that no records were inserted. The pre-mutation session, first repaired session and replay comparison were distinct as described in the structured evidence.


Actual original baseline quarantine occurrences checked by hosted SQL (immutable original hashes in structured data):

| Source reference | Error code | Field |
|---|---|---|
| SS-BAD-CARRIER | REQUIRED_FIELD | carrier |
| SS-BAD-DATE | INVALID_CALENDAR_DATE | promised_end |
| SS-BAD-AMBIGUOUS | AMBIGUOUS_DATE | promised_end |
| TRK-0001-02 | CONFLICTING_DUPLICATE | event_ref |
| TRK-BAD-DATE | INVALID_CALENDAR_DATE | event_at |
| TRK-BAD-STATUS | UNSUPPORTED_VALUE | status |
| TRK-BAD-ORDER | REQUIRED_FIELD | order_ref |
| INV-BAD-AMOUNT | INVALID_AMOUNT | amount |
| INV-BAD-CURRENCY | UNSUPPORTED_CURRENCY | currency |
| INV-BAD-SCALE | UNSUPPORTED_PRECISION | amount |
| INV-BAD-LOCALE | AMBIGUOUS_AMOUNT | amount |

The hosted timeline query returned TRK-0007-02 at 2026-12-26 22:00 UTC, arrival ordinal 167, and TRK-0007-05 at 2026-12-29 22:00 UTC, arrival ordinal 164. The chronology follows event time despite reversed arrival. Four original valid orphan rows remain accepted: TRK-ORPHAN-SHARED, TRK-ORPHAN-TRACK, INV-ORPHAN-BILL and INV-ORPHAN-SHARED. `python -B "$root/verify-hosted-ingestion-detail.py"` exited 0 (hosted-ingestion-detail.json).

## D. Independent financial verification

Policy `swiftship-demo-v1`, analysis window 2026-11-30 through 2026-12-30 00:00 UTC. Local PostgreSQL and a fresh hosted scope were compared to the Python Decimal oracle, which computes each expected impact from independently read canonical fixture inputs and explicit policy rather than reusing SQL calculations. Both yielded 108 exact impact items, 2,610,157 cents and matching type, carrier and tier partitions.

| Metric | Hosted untouched scope |
|---|---:|
| Modeled total exposure | $26,101.57 |
| Billing overcharges | $9,190.04 |
| SLA breaches | 30 / 126 (23.81%) |
| Open quarantine | 11 |
| Financial ledger items | 108 |

The finance integration tests exercise Enterprise and Standard policy, exactly-at-deadline and one-second-late delivery, exact 48-hour and above-threshold stalls, billing tolerance equality and excess, cancelled and duplicate charges, posted credits, unposted refund claims, contradictory status, orphans, overlapping impacts, filtering and exact cent partitions. The oracle confirms the independent expected values behind the hosted ledger. Top groups and individual ranking are stored in the structured overview. The amount represents modeled exposure with multiple classifications, and action state does not establish settlement.

## E. Diagnosis and communications

The hosted SQL ranking was independently queried from actual active exceptions and financial impacts; the API rank and each detail DTO were compared field by field. All three ranked entries are SLA breaches.

| Order | Impact | Contract USD | Invoice USD | Promise UTC | Delivered UTC |
|---|---:|---:|---:|---|---|
| SS-0006 | $4,355.02 | $909.21 | $1,753.00 | 2026-12-13 21:00:00 | Undelivered |
| SS-0002 | $3,925.01 | $1,071.79 | $1,074.70 | 2026-12-05 21:00:00 | 2026-12-05 21:00:01 |
| SS-0013 | $1,398.02 | $460.94 | $455.03 | 2026-12-14 21:00:00 | 2026-12-14 22:00:00 |

The structured evidence contains exact exception IDs, source references, latest tracking timestamps, observations, unknown physical causes, next actions and drafts. All three grounding results were VERIFIED. The carrier dispute for the separate matched SS-0006 billing exception quotes the potentially disputable $843.79. The customer update for SS-0006 cites shipment evidence without promising an unsupported ETA. Both were reviewed through the UI and the customer draft was copied into the test clipboard; no messages sent. PostgreSQL-backed communication tests passed after intentional evidence identifier, timestamp and amount mismatch checks.

## F. Public application

Seven live Chrome tests passed in 1.4 minutes. They exercised anonymous entry without credentials or evaluator keys, KPI and scoped chart displays, three filters and an empty result, exception pagination and sorting, order search, opening all four categories, three side-by-side source columns, missing ERP evidence, diagnoses, both drafts, actual Data Health accounting, baseline replay, quarantine details and SHA-256 provenance. An intentionally aborted overview request exercised error feedback and retry.

## G. Operational stretch workflows

Two additional hosted tests passed separately. The API suite produced the following mutation sequence and confirmed that the second session stayed unchanged through the first session's operations.

| Operation | Exposure | Open quarantine |
|---|---:|---:|
| Before changes | $26,101.57 | 11 |
| Failed repair | $26,101.57 | 11 |
| Accepted repair of SS-BAD-CARRIER | $26,221.20 | 10 |
| Dirty feed and same-key retry | $26,251.20 | 12 |
| Approve, escalate, resolve | $26,251.20 | 12 |

S1: original missing carrier was shown with its precise error. Unsupported ALDER LINE was rejected; ALDER_LINE was accepted exactly once. Concurrent same-key corrections returned the same accepted result. A changed payload under the same key returned 409. The original SHA-256 stayed identical across two correction attempts, each pointing back to the original. The new modeled SLA impact is $119.63.

S2: simulation persisted 6 source occurrences, 3 inserted, 1 exact duplicate and 2 quarantined including a conflicting event. SQL verified the actual renamed ERP column and both accepted new tracking records, one orphan. Two $15.00 modeled handling items explain the $30.00 change. Identical simulation retry preserved the result. In a separate isolated local session, five distinct simulation keys produced deltas of $30.00, $15.00, $15.00, $15.00 and $15.00. The sixth returned 429. SQL measured 114 items totaling $26,191.57.

Independent modified-scope oracle: the original raw ERP row has USD 5,981.43 and STANDARD tier; policy specifies 200 basis points. Python Decimal independently rounded the penalty to 11,963 cents. The two distinct conflict/orphan causes each use the 1,500-cent reserve. Compared by economic key against the untouched hosted export, all 108 existing items were unchanged, exactly three new items appeared, and the modified 111-item ledger totaled 2,625,120 cents. `python -B "$root/verify-modified-decimal.py"` exited 0 (hosted-modified-decimal.json).

S3: the three actual audit rows show OPEN → DISPUTE_APPROVED → ESCALATED → RESOLVED, reason, UTC timestamp and matching actor scope. Same-key approval replay was idempotent; stale concurrent approval produced one 200 and one 409. Cross-session mutations returned 404. Persistence after browser reload was verified. Exposure stayed $26,251.20. A separate hosted UI test then used the previously untouched second scope after its baseline was exported and verified.

| Objective | Local/SQL | Hosted API | Hosted UI | Isolation | Provenance |
|---|---|---|---|---|---|
| S1 | PASS | PASS | PASS | PASS | PASS |
| S2 | PASS | PASS | PASS | PASS | PASS |
| S3 | PASS | PASS | PASS | PASS | PASS |

## H. Security and dependency findings

Hosted catalog read: PostgreSQL 17.12, provider TLS verified, 18 tables, 14 RLS-enabled, ten matching migration hashes. Both runtime roles lack superuser, create-role/database, inheritance, bypass-RLS and replication privileges. The pooled web login has membership in the restricted runtime role; it lacks direct exception-status update, raw update and audit write permissions. Source review confirmed opaque 32-byte tokens with hashed storage, cookie restrictions, expiration, transaction-local role and scope, parameterized queries and input and quota limits. Local API tests covered origin, session, media type, request size, malformed payload, safe PostgreSQL failure and rollback. Local expiry test verified 401 followed by fresh scoped bootstrap.

Public asset inspection scanned four HTML routes and 19 scripts with zero credential-pattern matches. Source scan found zero matching patterns. React output renders raw payload as text and the application does not execute or fetch untrusted strings. A post-patch hosted untrusted-text drill inserted one synthetic quarantined status containing inert SVG markup. The exact literal appeared in the raw evidence panel and the DOM contained zero elements with the marker attribute. The first audit assertion targeted the workspace before the raw panel text was ready; the evidence-focused retry passed using the same stored record. No CSV export or email send path was found. These are bounded defensive checks; a complete external penetration test or formal accessibility certification was outside the audit.

**Finding QA-01 (P2, dependency advisory):** npm audit at the starting revision returned exit 1, one moderate advisory for csv-parse 6.2.1. GHSA-8cw4-87c7-c6xx / CVE-2026-85063 affects the combined column-object grouping options. SwiftShip uses raw/info row arrays and neither vulnerable option, so the reviewed invocation is outside that path. The minimal fix pins 7.0.3 in the existing manifest and lockfile. A clean candidate install and full regression passed, and npm audit returned exit 0 with zero listed vulnerabilities. The patched candidate was released through the existing GitHub/Vercel path. A new hosted CSV upload then verified one actual insertion, one exact repeat and one quarantined wrong-column-count row, with stable same-key retry and SQL exposure. [Advisory](https://github.com/advisories/GHSA-8cw4-87c7-c6xx)

**Finding QA-02 (P3, evidence documentation):** Phase 06 section E still labeled the hosted baseline “Not run” while its structured evidence and later sections already verified it. The current hosted scope re-established every listed value. The report receives a factual correction referencing current evidence.

## I. Deployment and reliability

The starting deployment was Ready. After the minimal parser upgrade, public commit 14667cb0441bd8bfcdaba6333b730ee2f39f8d37 deployed as dpl_9RYPwJF2o9yCqPdpd3pRdrZXsGht. Vercel filtered by githubCommitSha reported Ready / Production (Current), and inspect confirmed the canonical alias, Node.js 24.x, npm ci, npm run build and iad1. Both revisions used the existing Vercel and Supabase projects and supported anonymous entry. Migration checksums matched the ten files. A read-only server activity check observed one idle swiftship_web backend and ssl=false for the server-side pooled hop. The admin session pooler client connection was TLS-verified. Application source requires verify-full and provider CA validation for the Vercel-to-pooler connection. The catalog observation does not establish encryption of the internal managed service hop. No new database or paid service was created in production. Hosted sessions expire after 24 hours. Existing documented bounds include six new scopes per client per hour and five simulation requests per scope. Fresh tests were serialized and reused authenticated test scopes within the quota. No expired-scope cleanup scheduler is present; monitor storage and free-tier availability. Earlier measured first-load latency was 5–6 seconds. The post-patch fresh browser rendered all KPIs in 8.185 seconds, observed the loading status, and preserved the exact scope and metrics across refresh. Browser tests used the actual loading UI and configured hosted assertion tolerance.

## J. Browser accessibility and responsiveness

Live tests covered 1440, 1024, 768 and 375 px, including all key routes, no document-width overflow, side-by-side evidence at desktop, mobile evidence and action history, keyboard recovery from 404, Escape/return-focus from the methodology dialog, reduced-motion mode, and hero animation/font/media checks. Empty filter state and error retry were exercised. The numerical display and database values agreed. Screenshots are retained in the machine-local output directory. Keyboard focus was independently confirmed with a visible two-pixel outline and Escape returned focus to the methodology trigger. **Finding QA-03 (P3):** computed chart axis text is 11 px with RGB(102,102,102) against RGB(25,25,25), a measured contrast ratio of 3.06:1. This is below 4.5:1 for normal-sized text. The dashboard has exact numeric KPI and tabular summaries, so the audit leaves the approved chart style for a separately authorized accessibility improvement. T30 is partial for contrast. Broader assistive-technology compatibility remains unverified.

## K. Broken-record interview rehearsal

An isolated local production HTTP server received a new malformed synthetic tracking row QA-BROKEN-01 with a valid order reference and no carrier. The upload returned one quarantine with REQUIRED_FIELD at carrier. The original payload and SHA-256 were retrieved. Validation and replay with ALDER_LINE succeeded and the original raw payload remained unchanged. Upload through successful replay plus authoritative overview took 1,246 ms. The fixed historical analysis cutoff excludes this late-arriving normal upload; financial exposure remained $26,101.57. This is different from the controlled fixture-clock correction in the hosted stretch test, where the new SLA penalty appears immediately.

The applicant should understand the source identity/hash, normalized data and immutable original, scope and cutoff policy, SQL ledger impact key, action idempotency and isolation boundaries. See the Phase 09 checklist.

## L. Executed checks

The machine-local output root is `phase-08/` under the workspace evidence location for this session. Commands below use that path as `$root`. Local tests ran on disposable PostgreSQL 17.12 and a byte-compared NTFS source copy for Next.js. Hosted browser commands set SWIFTSHIP_PUBLIC_URL to the canonical HTTPS origin, use one worker and capture actual screenshots. The shared test cookie is private and is excluded from published evidence.

| Exact command | Exit | Outcome | Output |
|---|---:|---|---|
| `npm.cmd run db:migrate` | 0 | 10 applied | migrate.log |
| `npm.cmd run db:policy` | 0 | Policy only | policy.log |
| `npm.cmd run db:migrate` (repeat) | 0 | 0 applied, 10 verified | migrate-replay.log |
| `npm.cmd run test:fixtures` | 0 | 9 passed | fixtures.log |
| `npm.cmd run test:integration` | 0 | 11 passed | database.log |
| `npm.cmd run test:ingestion` | 0 | 6 passed | ingestion.log |
| `npm.cmd run test:finance` | 0 | 2 passed | finance.log, finance.json |
| `npm.cmd run verify:finance -- "$root/finance.json"` | 0 | 108 exact items | decimal.log |
| `npm.cmd run test:communications` | 0 | 2 passed | communications.log |
| `npm.cmd test` | 0 | 9 passed | unit.log |
| `npm.cmd run typecheck` | 0 | Strict TS passed | typecheck.log |
| `npm.cmd run lint -- --max-warnings=0` | 0 | Zero lint warnings | lint.log |
| `npm.cmd run build` | 0 | Actual production build | build.log |
| `npm.cmd run test:ingestion:api -- --output "$root/local-api"` | 0 | 3 passed | local-api.log |
| `npm.cmd exec -- playwright test --config playwright.workflows.config.ts operations.spec.ts --output "$root/hosted-operations"` | 0 | 1 hosted API test (50.7s) | hosted-operations.log |
| `npm.cmd run test:e2e -- --workers=1 --output "$root/hosted-browser"` | 0 | 7 hosted browser tests | hosted-browser.log |
| `npm.cmd exec -- playwright test --config playwright.workflows.config.ts evaluator.spec.ts --output "$root/hosted-workflow-ui"` | 0 | 1 hosted browser test (37s) | hosted-workflow-ui.log |
| `python -B "$root/verify_workflow_sql.py" hosted $proof.FullName` | 0 | SQL repair/simulation ledger, 3 audit rows | hosted-workflow-sql.json |
| `npm.cmd run verify:finance -- "$root/hosted-fresh-baseline.json"` | 0 | 108 exact hosted items | hosted-decimal.log |
| `node "$root/verify-diagnoses.mjs"` | 0 | 3 ranked diagnoses, 2 drafts | hosted-diagnoses.json |
| `python -B "$root/hosted-catalog.py"` | 0 | Read-only catalog, grants, counts, checksums, rank | hosted-catalog.json |
| `node "$root/verify-hosted-assets.mjs"` | 0 | Zero credential pattern matches | hosted-credential-scan.json |
| `node "$root/interview-quota.mjs"` | 0 | Broken record repaired, rate limit 429, expiry 401/recovery | interview-and-quota.json |
| `npm.cmd audit --json` | 1 | One moderate advisory | dependency-audit.json |
| `git grep -I -l -P -e <credential-pattern> HEAD` | 1 | No matching tracked paths | credential-source.log |
| `git diff --check` | 0 | Clean whitespace | Git |
| `npm.cmd install csv-parse@7.0.3 --save-exact --package-lock-only --ignore-scripts --no-audit --no-fund` | 0 | Two lock/manifest files changed | csv-patch-lock.log |

The Playwright audit copy added a private storage-state capture/reuse mechanism so the second scope could be reserved for baseline checks and later used for the UI mutation test. Assertions were unchanged. The initial supplementary local DB provisioning invocation used an incorrect environment variable and returned exit 1 before applying migrations. Repeating it with TEST_DATABASE_URL applied all ten migrations and policy to both dedicated candidate databases.

## M. Findings and retesting

QA-01 through QA-03 are the technical findings identified in the audited paths. No reproduced incorrect baseline, evidence loss, cross-session read/write, or inaccessible mandatory route was found. The dependency update passed the complete local regression and the hosted CSV retest. The documentation correction is reflected in the Phase 06 report. QA-03 remains open as described. The original application source, demo inputs, policy, SQL engine, UI and database migrations are preserved. The candidate matched 180 tracked file hashes against the working tree, with the separately revised historical document excluded.

## N. Applicant-owned handover

**P1 final submission blocker.** CUSTOMER_HANDOVER.md did not exist at inspection. T39 and D1–D5 remain NOT COMPLETE. The applicant must personally write the required 1–2 pages for the VP of Operations, covering diagnosis, 30-day opportunity and KPIs, day-one and weeks 2–4 plans, required IT/ERP access, carrier outage and quarantine pileup runbooks. Only verified factual evidence and a checklist have been provided.

## O. Release requirements and risks

- P1: applicant handover absent. Owner: applicant.
- Submission: the actual form receipt was not supplied or created; owner: applicant.
- Operational: free-tier capacity and initial cross-region database latency require availability monitoring. Bootstrap and mutation quotas remain enforced; a new client scope is not unlimited. No scheduled expired-session cleanup.
- Optional: walkthrough video and its actual README link unverified; S4 NOT RUN. S5 deferred.
- P3: chart-axis contrast 3.06:1; improve normal-text contrast in a targeted future visual maintenance change. Owner: frontend integrator.
- Browser evidence is representative and does not constitute exhaustive assistive-technology testing.

## P. Phase 09 readiness

Independent technical evidence is available for release preparation. Final submission remains blocked on Part D. The applicant owns authorship, video if claimed and submission. [Structured evidence](phase-08-hosted.json) · [Phase 09 handoff](../phase-09-handoff.md)


## Q. Patched release regression

The only runtime diff was the csv-parse direct dependency and its lockfile record. Local patch commit: 15bcc11e73393765e2db46d9f45e5f4d866e13f9. Public patch commit: 14667cb0441bd8bfcdaba6333b730ee2f39f8d37 (identical tree). Public deployment was Ready; build duration 45 seconds. No migration or financial rule changed.

| Exact command | Exit | Actual result | Evidence |
|---|---:|---|---|
| `npm.cmd ci --prefer-offline --no-audit --no-fund` | 0 | 455 packages, 4 minutes; one ESLint end-of-support notice | patched-install.log |
| `npm.cmd audit --json` | 0 | Zero listed vulnerabilities | patched-audit.json |
| `node scripts/db.mjs migrate` and `node scripts/db.mjs policy` (each isolated HTTP and workflow database) | 0 each | Ten migrations, policy initialized | patch_http-migrate.log, patch_http-policy.log, patch_workflow-migrate.log, patch_workflow-policy.log |
| `npm.cmd run test:fixtures` | 0 | 9 passed | patched-fixtures.log |
| `npm.cmd run test:integration` | 0 | 11 passed | patched-database.log |
| `npm.cmd run test:ingestion` | 0 | 6 passed | patched-ingestion.log |
| `npm.cmd run test:finance` | 0 | 2 passed | patched-finance.log |
| `npm.cmd run verify:finance -- "$root/patched-finance.json"` | 0 | 108 exact items, 2,610,157 cents, partitions match | patched-decimal.log |
| `npm.cmd run test:communications` | 0 | 2 passed | patched-communications.log |
| `npm.cmd test` | 0 | 9 passed | patched-unit.log |
| `npm.cmd run typecheck` | 0 | Passed | patched-typecheck.log |
| `npm.cmd run lint -- --max-warnings=0` | 0 | Zero warnings | patched-lint.log |
| `npm.cmd run build` | 0 | Production compile and route generation | patched-build.log |
| `npm.cmd run test:ingestion:api -- --output "$root/patched-local-api"` | 0 | 3 passed, 25.2s | patched-local-api.log |
| `npm.cmd run test:e2e -- --workers=1 --output "$root/patched-local-browser"` | 0 | 7 passed, 48.5s | patched-local-browser.log |
| `npm.cmd exec -- playwright test --config playwright.workflows.config.ts --output "$root/patched-local-workflows"` | 0 | 2 passed, 35.6s | patched-local-workflows.log |
| `node "$root/patched-interview-quota.mjs"` | 0 | Repair 1,863ms; 5 simulations, 429, expiry 401 and exact restored baseline | patched-interview-quota.log |
| `node "$root/audit-accessibility.mjs"` | 0 | Measured chart axis 3.06:1 and visible keyboard focus | hosted-accessibility.json |
| `git push origin HEAD:refs/heads/main` (publication branch) | 0 | Fast-forward to 14667cb | Git |
| `npx.cmd --yes vercel ls swiftship --environment production --meta githubCommitSha=14667cb0441bd8bfcdaba6333b730ee2f39f8d37 --scope sonus-projects-d425357c` | 0 | Ready / Production (Current) | patched-deploy-ready.log |
| `npx.cmd --yes vercel inspect https://swiftship-flax.vercel.app --scope sonus-projects-d425357c` | 0 | Canonical alias and deployment Ready | patched-vercel-inspect.log |
| `npx.cmd --yes vercel project inspect swiftship --scope sonus-projects-d425357c` | 0 | Node 24.x and expected commands | patched-vercel-project.log |
| `node "$root/verify-patched-csv.mjs"` | 0 | 3 received, 1 inserted, 1 duplicate, 1 quarantine; exact idempotent replay; grounding VERIFIED | patched-hosted-csv.json |

The live post-upgrade parser drill reused the second already-mutated hosted audit scope. Batch b283daf8-2ec0-4883-a48f-23d01ac34c66 accepted new ERP identity QA-PATCH-CSV-93915892, accounted for the exact repeat and retained one malformed raw record with CSV_COLUMN_COUNT (1 column; header defines 13). Quarantine count increased from 12 to 13 and exposure stayed at $26,251.20, as normal uploads occur after the frozen analysis cutoff. The original input checksum is in the structured evidence. After the per-client allocation window expired, a fresh anonymous browser session on the patched production deployment passed all four KPI checks and SQL baseline verification. This preserved the actual quota boundary.

### Additional deployment and rendering probes

| Command | Exit | Observed result |
|---|---:|---|
| `npx.cmd --yes vercel env ls production --scope sonus-projects-d425357c` | 1 | Unlinked publication worktree; explicit project required |
| `npx.cmd --yes vercel env ls --environment production --project swiftship --scope sonus-projects-d425357c` | 0 | Production DATABASE_URL is secret/hidden; APP_ORIGIN and CA config present |
| `Invoke-RestMethod -Uri 'https://api.github.com/repos/drannonymousxx/FDEfinance'` and `Invoke-RestMethod -Uri 'https://api.github.com/repos/drannonymousxx/FDEfinance/branches/main'` (unauthenticated) | 0 | Public repository, exact deployed patch SHA |
| `node "$root/verify-hosted-assets.mjs"` (patched alias) | 0 | Four HTML routes, 19 scripts, zero credential-pattern matches |
| `node "$root/verify-untrusted-text.mjs"` | 1 | Test selector checked the workspace before raw text was available; uploaded synthetic row persisted |
| `node "$root/verify-untrusted-text-retry.mjs"` | 0 | Actual raw payload panel rendered the literal marker, with zero matching DOM elements |

The observed post-patch untrusted status was QA-TEXT-109ec71d, UNSUPPORTED_VALUE at status. Its raw SHA-256 and batch ID are available in structured evidence.

The candidate fixture generator check `npm.cmd run db:generate -- --check` exited 0 and reproduced all 11 files (patched-fixture-reproduce.log). The public GitHub Actions query for the exact patched SHA returned one completed Foundation checks run with success. [Actual CI run](https://github.com/drannonymousxx/FDEfinance/actions/runs/52808672063)

### Final fresh-session production baseline (31 December 2026, 00:04 IST)

| Command | Exit | Observed result | Evidence |
|---|---:|---|---|
| `node "$root/verify-patched-fresh.mjs"` | 0 | Four exact KPI values; 8,185 ms bootstrap/render; visible loading status; Secure/HttpOnly/Lax host cookie; refresh persistent; 375 px no overflow | patched-hosted-fresh-browser.json, patched-hosted-fresh-overview.png, patched-hosted-fresh-mobile.png |
| `python -B "$root/verify-patched-fresh-sql.py"` | 0 | SQL found exactly 108 active items and 2,610,157 cents, 941 original occurrences | patched-hosted-fresh-sql.json |
| `npm.cmd run verify:finance -- "$root/patched-hosted-fresh-sql.json"` | 0 | All 108 independent Decimal items and partitions match | patched-hosted-fresh-decimal.log |

The fresh scope contained one actual 941-occurrence baseline batch, 927 accepted, three exact repeats and 11 quarantines. The UI returned $26,101.57 total exposure, 23.81% SLA breach rate, $9,190.04 billing overcharges and 11 open quarantines. Its scope was unchanged by refresh. The patch and prior hosted workflow acceptance remain valid. No mandatory technical feature failed. Phase 08 stays PARTIAL because the applicant-owned Part D document is absent and chart-axis contrast is recorded as a non-blocking accessibility finding.
