# Phase ownership and integration

Only the lead integrates `main`. Create branches `phase/<two-digit-phase>-<area>` with sibling worktrees after the foundation commit, for example `phase/01-data-schema` in `swiftship-p01-data`. Use a clean worktree per session. Do not share in-progress edits. No worker commits another owner's files without lead coordination.

| Session | Owns | Interfaces and dependencies |
|---|---|---|
| Codex 1, primary integrator | Root configuration, lockfile, shared lib/contracts, lib/server, demo-session and security coordination, CI and release | Own migration sequencing, schema/API approvals and merge order; rerun full checks before public release |
| Codex 2, data engineering | supabase/migrations base/P02, supabase/tests, data/seeds, data/fixtures, lib/validation, lib/ingestion, data integration tests | Start P01 from the frozen DB/finance contracts; then publish seed manifest and ingestion/schema evidence |
| Codex 3, finance | Ordered reconciliation migrations after data, lib/services/reconciliation, lib/services/finance, lib/communications, financial tests | Schema freeze → SQL ledger → authoritative overview/detail DTOs → deterministic templates; do not edit base migrations |
| Antigravity 1, frontend | app pages, components and UI-specific tests, excluding app/api and shared config | Build against DTOs and 08_UI_UX_SPEC; wire only validated endpoints; ship without mock data |
| Antigravity 2, stretch | Workflow components, dedicated replay/simulation/action services, assigned routes and migrations | P06 mandatory acceptance first; preserve shared validators and scoped transactions |
| Antigravity 3, independent QA | Read-only validation first; evidence and isolated regression tests with lead approval | Verify SQL amounts, source correspondence, authorized scope, public no-login and app accessibility |

Merge P01 → P02 → P03 → P04 → P05, then P06 integration/public release and applicant handover. P07 starts after P06 acceptance. P08 cross-checks mandatory and claimed stretches, and P09 covers actual video/release/submission. Use STATUS_TRACKER and ANTI_ICE_LOG with exact commands and observed output. Real service directories appear with their implementation. Preserve original assignment PDF privately.

| Directory | When populated |
|---|---|
| app, components, lib/contracts, lib/server, tests/unit, tests/e2e, docs, .github | P00 |
| supabase/migrations, supabase/tests, data/seeds, data/fixtures, tests/integration, lib/db | P01 |
| app/api, lib/validation, lib/ingestion, lib/demo | P02 |
| lib/services | P03 |
| lib/communications | P04 |
