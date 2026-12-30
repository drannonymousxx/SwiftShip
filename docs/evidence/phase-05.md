# Phase 05 — frontend implementation and verification

## Scope

Started from Phase 04 commit 577097b79e95465bd778276d419d92cdb5c6089d on branch phase/05-control-tower. Reviewed the assignment, engineering rules, UI specification, Phase 04/05 evidence contracts, supplied hero prompt and HTML source, hero and dashboard screenshots and installation brief. The single-file Orbit brief served as a reference for the Next.js product hero. The Phase 05 implementation override governs the five-route product.

Used the installed shadcn/ui, design-taste-frontend, UI/UX Pro Max, Awesome Claude Design reference catalog and Design Motion Principles instructions. UI/UX Pro Max ran a local finance operations design-system search. Taste Skill ran a dashboard reference selection. The working pattern is a compact scoped dashboard, a sortable ledger and evidence alongside decisions. Chrome ran through Playwright.

## Implementation

- Installed @efferd/dashboard-3 through shadcn, configured its public registry and preserved the existing SwiftShip button. Adapted the block using its Card and Table primitives. Removed generated conversation mockups and unused dependency additions. The final lockfile adds cn 0.5.2 for the installed primitives.
- The Inter variable font and masked title timing come from the supplied hero. The artwork is original, static and styled in black, violet and mint. The referenced moving background has unverified reuse rights. See the [design tokens and adaptation notes](../architecture/frontend-design.md).
- Five primary routes are listed in the [Phase 06 handoff](../phase-06-handoff.md). No new migration is required. The only API extensions are optional impact sort and per-source batch counts.
- The overview and data health values come from a real scoped synthetic demo session. The verified ledger total is 2,610,157 cents, with 108 individual items, 919,004 billing-overcharge cents, 30/126 SLA breaches (23.81%) and 11 open quarantine.
- Real baseline replay returned the saved batch without inserting new records. The baseline batch contains 941 occurrences, 927 accepted, three exact replays and 11 quarantined, including one conflict.
- Browser workflow inspected all four exception categories, three side-by-side evidence columns at desktop, absent ERP in an orphan case, both drafts, clipboard output, SQL filters, empty results, method dialog focus, source counts, replay, rejected payload provenance and recovery from a failed overview request. Routes were checked at 1440, 1024, 768 and 375 px as applicable.

## Executed checks

Windows PowerShell used npm.cmd. Build and browser checks used byte-verified runtime source on NTFS because this project's E: drive is exFAT. Direct service regressions ran in the project workspace. Chrome was used locally. Exact logs are in the Phase 05 local evidence directory. The fresh PostgreSQL database was swiftship_phase05_test on PostgreSQL 17.12.

| Command | Exit | Result | Log |
|---|---:|---|---|
| npx.cmd --yes shadcn@latest add @efferd/dashboard-3 --dry-run | 0 | Planned 41 file operations and identified a shared button collision | CLI preview |
| npx.cmd --yes shadcn@latest add @efferd/dashboard-3 --yes --overwrite | 0 | 38 new files in final install attempt, 1 updated, 2 prior identical; shared button restored | CLI install |
| npm.cmd ci --no-audit --no-fund | 0 | Lockfile install on NTFS | install.log |
| npm.cmd run db:migrate | 0 | Nine fresh migrations in isolated database | fresh-migrate.log |
| npm.cmd run db:migrate | 0 | Nine earlier migrations checksum-verified on repeat | reg-0.log |
| npm.cmd run db:policy | 0 | Policy-only initialization | fresh-policy.log |
| npm.cmd run test:fixtures | 0 | 9 tests | reg-1.log |
| npm.cmd run test:integration | 0 | 11 PostgreSQL tests | reg-2.log |
| npm.cmd run test:ingestion | 0 | 6 PostgreSQL tests | reg-3.log |
| npm.cmd run test:finance | 0 | 2 PostgreSQL tests | reg-4.log |
| npm.cmd run test:communications | 0 | 2 PostgreSQL tests | reg-5.log |
| npm.cmd test | 0 | 9 unit tests | reg-6.log |
| npm.cmd run typecheck | 0 | Strict TypeScript | type-release.log |
| npm.cmd run lint -- --max-warnings=0 | 0 | Zero warnings | lint-release.log |
| npm.cmd run verify:finance -- <finance.json> | 0 | 108 items, exact carrier/tier/type partitions | oracle.log |
| npm.cmd run build | 0 | Production application and API routes built | build-release.log |
| npm.cmd run test:e2e -- --workers=1 --output <browser-accepted> | 0 | Seven browser tests, including the supplied Inter font and hero motion | browser-accepted.log |
| npm.cmd run test:ingestion:api | 0 | Three production HTTP tests, including source counts, ascending cursor scope and communications authorization | api-final.log |
| git diff --cached --check | 0 | No whitespace errors | final staged check |
| Repository and client-bundle credential pattern scan | 1 | No matches | staged Git and built static JS scans |

First integration browser run caught ambiguous filter labels. An expanded layout test caught a strict indexed-access assertion. A dedicated motion test initially expected none where Chrome reports the equivalent identity matrix. The corrected assertions and server interfaces were rerun. The CI workflow now provisions disposable PostgreSQL with a separate restricted runtime. YAML was parsed locally. Hosted Actions execution and public deployment remain pending.

## Browser evidence

Final screenshot output uses the local Phase 05 evidence directory under screenshots. Files are landing-1440.png, landing-375.png, overview.png, overview-mobile.png, exceptions.png, investigation.png, investigation-mobile.png, data-health.png and quarantine.png. The in-product preview is an optimized capture of the real baseline overview.

## Phase 06

L2–L4, T25–T26 and the Phase 05 portion of C2 passed locally. Existing regression evidence covers session isolation and idempotency. Hosted L1/T27–T29 release checks, public links, and applicant-authored Part D remain Phase 06 work. The verified application is ready for integration.
