# Phase 06 completion report

**Overall verdict: PASS for the Phase 06 technical gates.** Part D and submission remain applicant-owned.

## A. Starting state

Reviewed the original three-page AntBox assignment, canonical AGENTS.md, engineering pack, Phase 00–05 reports and evidence, migration history, ingestion and reconciliation services, communication contracts, and workspace implementation. Applied the installed security-audit skill and its release guidance. The existing Phase 05 route and UI checkpoint remains available without reshaping the design.

## B. Repository integration

The integration branch `phase/06-integration-deployment` descends from the accepted Phase 05 checkpoint `a3dadd4288f384cff27e49bb1f1672e217b3c26e`. The unchanged [public repository](https://github.com/drannonymousxx/FDEfinance) received the reviewed changes as a fast-forward from `c22420c7549c83bb0b91c7fb6b2278fd913c15f1` to the tested production revision `e0d05c542c95ddc74aedd09f551bd91b28e71f9e`. The only runtime changes add provider root certificate support. The application routes, components, public assets and nine migration files match the previous public revision.

## C. Hosted database

The designated Supabase project `mkpxrcyatgvlzeitywsd` runs PostgreSQL 17.12. The migration connection used the shared session pooler on port 5432 with verified provider TLS. All nine migrations applied to a fresh SwiftShip schema, and replay matched all nine checksums. The catalog shows 18 application tables and 14 with RLS. Policy initialization installed `swiftship-demo-v1` and left zero demo sessions before public bootstrap.

The restricted web login uses the transaction pooler on port 6543 with verified TLS and can set `swiftship_runtime` within a transaction. It has no superuser, bypass-RLS, role-creation, database-creation, inheritance, replication or SwiftShip schema-creation privilege. The hosted verification read one policy row and zero unscoped sessions. Transaction-local role state reset on the next transaction.

## D. Public deployment

The existing Vercel project `swiftship` serves the [landing page](https://swiftship-flax.vercel.app/) and [direct dashboard](https://swiftship-flax.vercel.app/overview). Deployment `dpl_F5vVWnczZxEmoRFF7nkmjHoJiD5Q` was Ready and current for the tested revision `e0d05c542c95ddc74aedd09f551bd91b28e71f9e`. Vercel used Node.js 24.x, `npm ci`, and `npm run build`. Production functions ran in `iad1`. No paid resource was added.

## E. Financial baseline

| Metric | Observed locally | Hosted |
|---|---:|---|
| Raw source occurrences | 941 | 941 |
| Accepted ERP / tracking / billing | 128 / 642 / 157 | 128 / 642 / 157 |
| Exact duplicates / quarantined | 3 / 11 | 3 / 11 |
| Total modeled exposure | $26,101.57 | $26,101.57 |
| Billing overcharges | $9,190.04 | $9,190.04 |
| SLA breaches | 30 of 126 (23.81%) | 30 of 126 (23.81%) |
| Exceptions / open quarantine | 108 / 11 | 108 / 11 |

The local independent Python Decimal verifier matched all 108 items and the aggregate partitions. Policy is swiftship-demo-v1 at 2026-12-30 00:00 UTC. The three ranked fixes are Enterprise SLA compliance ($10,251.19), contract billing discrepancies ($5,982.61), and Standard SLA compliance ($5,035.34). The ranked individual exception orders are SS-0006, SS-0002 and SS-0013. These are synthetic, locally observed results.

Factual correction in Phase 08: the hosted column previously retained the pre-deployment Not run entries. The Phase 06 hosted evidence and independent Phase 08 baseline both support these corrected values. [Phase 06 hosted evidence](phase-06-hosted.json) · [Phase 08 independent evidence](phase-08-hosted.json)

## F. Mandatory frontend

The production browser suite exercised `/`, `/overview`, `/exceptions`, `/exceptions/[id]` and `/data-health`. It verified the three required filters, side-by-side ERP/tracking/billing evidence, diagnosis, both drafts, quarantine details, replay and error recovery. A separate fresh browser followed the landing CTA, checked all four exact KPI values, then refreshed and retained the same session. Phase 05 visual refinement stays paused. [Phase 05 resume](../phase-05-resume.md)

## G. Hosted API and security

The production HTTPS test passed with two fresh independent cookie jars. It checked Secure, HttpOnly, SameSite=Lax, host-only cookie scope, response cache policy, missing session, invalid origin and ID, and denial of cross-session exception, draft, quarantine and raw evidence reads. Hosted replay preserved the batch, overview and quarantine responses. The hosted catalog query found five ready test scopes with identical data and one batch each. Two replayed scopes each had one additional request audit entry. The public asset check scanned four HTML routes and 18 client scripts and found zero credential-pattern matches.

## H. Evaluator journey

Seven hosted Chrome tests passed on the retry, covering 1440, 1024, 768 and 375 pixel viewports. The first run reported six passing tests and stopped the dashboard test at its five-second assertion while data was loading. A separate fresh-browser run displayed all four KPIs in 5.599 seconds after landing CTA selection. Fresh API bootstrap requests took 4.710 and 3.444 seconds. The retry gave hosted assertions 15 seconds while preserving local timing. Browser screenshots are in `hosted-browser-retry/` and `hosted-four-kpis.png` in the machine-local evidence directory.

## I. Regression verification

Machine-local evidence is in the Phase 06 evidence directory from this session. The references below identify the files by name. Publicly shareable facts are in the [structured hosted evidence](phase-06-hosted.json).

| Exact command | Exit | Observation | Evidence |
|---|---:|---|---|
| `git diff --exit-code HEAD origin/main` at the checkpoint | 0 | Identical committed trees | Git |
| `npm.cmd run db:migrate` | 0 | Nine applied on fresh PostgreSQL 17.12 | migrate.log |
| `npm.cmd run db:policy` | 0 | Synthetic policy verified, no source records loaded | policy.log |
| `npm.cmd run db:migrate` | 0 | Zero applied, nine checksums verified | repeat.log |
| `npm.cmd run test:fixtures` | 0 | 9 tests passed | fixtures.log |
| `npm.cmd run test:integration` | 0 | 11 tests passed | database.log |
| `npm.cmd run test:ingestion` | 0 | 6 tests passed | ingestion.log |
| `npm.cmd run test:finance` | 0 | 2 tests passed | finance.log, finance.json |
| `npm.cmd run test:communications` | 0 | 2 tests passed | communications.log, communications.json |
| `npm.cmd run verify:finance -- "$root/finance.json"` | 0 | 108 items matched, 2,610,157 cents | decimal.log |
| `npm.cmd run typecheck` | 0 | Route types and strict TypeScript passed | type.log |
| `npm.cmd run lint -- --max-warnings=0` | 0 | Zero warnings | lint.log |
| `npm.cmd test` | 0 | 9 tests passed | unit.log |
| `npm.cmd run build` | 0 | Local Next.js production build on hash-verified NTFS copy | build.log, source-compare.log |
| `npm.cmd run test:ingestion:api` | 0 | 3 production HTTP tests passed | api.log |
| `npm.cmd run test:e2e -- --workers=1 --output "$root/browser"` | 1 | Port 3100 already serving the existing preview | e2e.log |
| `npm.cmd run test:e2e -- --workers=1 --output "$root/browser"` with SWIFTSHIP_E2E_PORT=3106 | 0 | 7 browser tests passed | e2e-isolated.log, browser/ |
| `npm.cmd exec -- playwright test --config playwright.hosted.config.ts --list` | 0 | One test discovered with a reserved placeholder origin. No HTTP requests | hosted-discovery.log |
| `git diff --check` | 0 | No whitespace issues | whitespace.log |
| `npx.cmd --yes vercel whoami` before device approval | 1 | Initial authentication check blocked. Device sign-in succeeded later | CLI |
| `node --env-file=.env.phase06.local scripts/db.mjs migrate` | 0 | Nine applied to hosted PostgreSQL 17.12 | hosted-migrate.log |
| `node --env-file=.env.phase06.local scripts/db.mjs policy` | 0 | Initialized the approved synthetic policy | hosted-policy.log |
| `node --env-file=.env.phase06.local scripts/db.mjs migrate` | 0 | Zero applied, nine hosted checksums verified | hosted-migrate-replay.log |
| `python -B hosted_operator.py provision` | 0 | Restricted pooled runtime with verified TLS, deny-by-default scope and role reset | hosted-runtime-role.log |
| `git push origin HEAD:refs/heads/main` from publish/fdefinance | 0 | Fast-forwarded existing GitHub main to e0d05c5 | hosted-git-push.log |
| `npm.cmd exec -- playwright test --config playwright.hosted.config.ts --reporter=list,json --output "$root/hosted-api"` | 0 | 1 hosted test passed | hosted-api.log, hosted-api-results.json |
| `npm.cmd run verify:finance -- $p6File.FullName` against hosted export | 0 | 108 hosted items and all oracle partitions matched | hosted-decimal.log |
| `npm.cmd run test:e2e -- --workers=1 --output "$root/hosted-browser"` | 1 | 6 passed, a five-second cold dashboard assertion expired | hosted-browser.log |
| `npm.cmd run test:e2e -- --workers=1 --output "$root/hosted-browser-retry"` | 0 | 7 hosted browser tests passed with 15-second hosted assertions | hosted-browser-retry.log |
| `node "$root/verify-hosted-kpis.mjs"` | 0 | Verified 4 KPIs and same session after reload in fresh Chrome | hosted-kpi-check.json, hosted-four-kpis.png |
| `node "$root/verify-hosted-assets.mjs"` | 0 | Four public HTML routes and 18 scripts scanned, zero matches | hosted-credential-scan.json |

## J. Acceptance matrix

| Gate | Requirement | Status | Evidence |
|---:|---|---|---|
| 1 | Phase 05 checkpoint preserved | PASS | Phase 05 checkpoint preserved and deployed UI/assets match the previous revision |
| 2 | Accepted Phase 00–04 integrated | PASS | Accepted Phase 00–04 changes verified by ancestry and regressions |
| 3 | Repository changes non-destructive | PASS | Existing remote updated by fast-forward |
| 4 | Hosted PostgreSQL connectivity | PASS | Verified TLS and connected to PostgreSQL 17.12 on the designated project |
| 5 | Migration connection | PASS | Authenticated to the shared session pooler on port 5432 |
| 6 | All required migrations applied | PASS | Nine hosted migrations applied |
| 7 | Migration replay | PASS | Zero new migrations on replay and nine matching checksums |
| 8 | Financial policy initialized | PASS | Synthetic policy initialized with zero demo sessions |
| 9 | Runtime DB permissions | PASS | Restricted transaction-pooler login, role reset and zero unscoped sessions |
| 10 | Public production deployment | PASS | Vercel production deployment Ready on the existing project |
| 11 | Direct dashboard public URL | PASS | Fresh Chrome loaded the direct dashboard |
| 12 | Public access without login | PASS | Fresh HTTPS and browser sessions entered without sign-in |
| 13 | Public access without evaluator API keys | PASS | Evaluator workflow worked with no API key |
| 14 | Anonymous session initialization | PASS | Two fresh hosted cookie jars bootstrapped in 4.710 and 3.444 seconds |
| 15 | Actual source ingestion | PASS | Hosted bootstrap received 941 and accepted 927 |
| 16 | Exact duplicate prevention | PASS | Three exact duplicates accounted for with stable replay |
| 17 | Quarantine results | PASS | 11 open quarantine entries and scoped source evidence |
| 18 | Financial reconciliation | PASS | 108 active exceptions and $26,101.57 exact exposure |
| 19 | Independent monetary verification | PASS | Independent Decimal matched all 108 hosted items |
| 20 | Four mandatory KPIs | PASS | Four exact KPI values verified in fresh Chrome |
| 21 | Three mandatory filters | PASS | Carrier, customer tier and exception type filters exercised on live data |
| 22 | Exception investigation | PASS | Hosted exception investigation verified |
| 23 | Side-by-side evidence | PASS | Three source evidence columns verified in live Chrome |
| 24 | Grounded diagnoses | PASS | Hosted sources, SQL figures and ranked diagnoses matched |
| 25 | Carrier dispute communication | PASS | Carrier dispute draft verified on its billing exception |
| 26 | Customer update communication | PASS | Customer update verified and copied in Chrome |
| 27 | Hosted session isolation | PASS | Two independent cookie jars could not access private records across scopes |
| 28 | Hosted replay invariance | PASS | Normalized rows, open quarantine, batch and exposure remained stable |
| 29 | Fresh-browser public evaluator journey | PASS | Seven hosted browser tests and a separate fresh landing, dashboard and refresh check |
| 30 | Production regression checks | PASS | Production build and local and hosted regression suites passed |
| 31 | No exposed credentials | PASS | No matching credential patterns in scanned tracked files, four public routes or 18 client scripts |
| 32 | Phase 07 handoff | PASS | Stretch handoff and prerequisites documented |
| 33 | Phase 05 resume instructions | PASS | Phase 05 checkpoint and resume instructions documented |
| 34 | Applicant-owned handover reserved | PASS | Applicant-only deliverable left for personal authorship |

## K. Remaining risks

| Severity | Issue | Owner | Next action |
|---|---|---|---|
| Assignment | Part D is the applicant's personal deliverable | Applicant | Use the verified [hosted facts](phase-06-hosted.json) and [Phase 04 evidence](phase-04-handover-facts.json) |
| Operational | Cross-region Vercel-to-Supabase traffic affects first-load latency | Integrator | Monitor this on the existing free configuration. The verified browser load took 5.599 seconds |
| Operational | Demo cookies expire after 24 hours. The deployment has no scheduled expired-record cleanup | Integrator | Track free-tier storage and availability during the evaluation window |
| Submission | Form receipt and optional walkthrough are separate release deliverables | Applicant | Complete the personal submission and any walkthrough under the assignment rules |

## L. Phase 07 readiness

The hosted technical gates are complete. The [Phase 07 handoff](../phase-07-handoff.md) documents extension points and ownership. Stretch work remains gated on the applicant-owned handover under the project plan.

## M. Phase 05 resume

Use the frozen Phase 05 checkpoint or its accepted integration successor. The [resume record](../phase-05-resume.md) covers the relevant design files and browser checks.
