# Phase 01 evidence

## Context and starting state

On entry, local `main` was clean at `6f00b120459bbc5be425bc3b8273227970d6d861`, immediately after verified foundation commit `d5495d3e5166e37a3dbcaea7e9db1dcbb190f16a`. `git worktree list --porcelain` returned one worktree. No schema, migrations or generated datasets were tracked. Phase 01 uses the isolated branch `phase/01-data-foundation`. Tested implementation commit: `f75d334fcf3944c12402b3128461d2f6544c2e83`. The subsequent evidence commit changes Markdown only.

All three pages of the original AntBox PDF were read. Its SHA-256 was `a8cdb1f49499e8f9008697ddccdb9b09894b05364da0e0fc0f4830086313e8eb`. The 17 named engineering documents, root README, Phase 00 decisions/evidence and all four architecture files were read in full. Hashes identified the duplicate planning copies. The current Next.js source, DTO and server environment contracts, npm configuration, git exclusions, workflows and tests were inspected. The PDF and defensive security skill were used. The installed Schema.org skill is outside database scope, and no installed PostgreSQL-specific skill was found. PostgreSQL official RLS, numeric and GiST guidance informed the implementation.

## Environment and observed SQL results

Docker CLI was installed, but its Desktop Linux engine pipe was unavailable. A temporary npm-packaged native PostgreSQL binary (`@embedded-postgres/windows-x64@17.12.0-beta.19`, package SHA-512 integrity verified), ran a **PostgreSQL 17.12** server listening on **127.0.0.1:55432** with SCRAM. The server reported x86_64 Windows. Tests used two new disposable databases on this cluster and the pinned Node PostgreSQL driver `pg@8.23.1`. A final live query confirmed only the IPv4 loopback listener and SCRAM auth in all HBA entries (17-local-endpoint.log).

- PostgreSQL catalog returned **18** application relations, **14** with RLS enabled, and **21** composite scope-bearing foreign keys.
- Both databases applied migrations `20261230151000`, `20261230151100`, and `20261230151200`. A rerun applied zero and verified all three stored checksums.
- Each canonical bootstrap stored **128 ERP orders, 642 events, 157 billing records, and 927 raw rows**. The repeat returned `created:false` with identical counts. These are canonical test loads.
- The unmatched evidence query preserved `TRK-ORPHAN-SHARED`, `TRK-ORPHAN-TRACK`, `INV-ORPHAN-SHARED`, and `INV-ORPHAN-BILL`. The shared reference appeared in both source systems.
- The precision probe returned original numeric `99999999999999.123456`, bigint cents `9007199254740993` serialized as text, and EUR FX `1.10000000`. These are storage probes and policy values, not business exposure.
- The actual SQL runtime role had no privileged or inherited parent capabilities. A scoped role query returned 128 own orders and zero from the second test scope. The tests checked PostgreSQL rejections for cross-session references, out-of-scope writes, raw rewrite/delete and private privilege reads. The application must still resolve sessions and bind the transaction context after token validation.
- The raw manifest accounts for **941 raw occurrences**: **132 ERP, 647 tracking, 162 billing**. It reports three exact replays, one conflicting duplicate and ten intentionally malformed occurrences. The tested files reproduce byte-for-byte and F01–F16 plus overlap are tied to actual file/ordinal/field values. [Manifest](../../data/seeds/manifest.json) · [Fault evidence](../../data/fixtures/fault-cases.json)

## Executed verification

| Exact command or operation | Exit | Observed result | Local evidence artifact |
|---|---:|---|---|
| `git status --porcelain=v1 --branch`, `git log -4 --oneline`, `git worktree list --porcelain` | 0 | Clean main baseline and one worktree | Git state above |
| `docker version --format '{{json .Server.Version}}'` | 1 | Desktop Linux engine pipe unavailable | Environment observation above |
| `npm.cmd pack @embedded-postgres/windows-x64@17.12.0-beta.19 --ignore-scripts --pack-destination <portable-dir> --json --fetch-timeout=120000 --fetch-retries=1` | 0 | Native archive matched registry SHA-512 | postgres/npm-pack.json |
| `initdb.exe -D <cluster> -U phase01_admin --auth=scram-sha-256 --encoding=UTF8 --locale=C --pwfile=<temporary-password-file>` and `pg_ctl.exe -D <cluster> -l <server.log> -o "-h 127.0.0.1 -p 55432" -w -t 40 start` | 0 | Initialized and started a dedicated loopback cluster | postgres/server.log |
| `node --input-type=module` connection query and two CREATE DATABASE statements | 0 | Actual server version and loopback socket; two fresh databases | 01-postgres.log |
| `npm.cmd install --save-exact pg@8 --no-audit --no-fund` and `npm.cmd ls pg --depth=0` | 0 | Installed and verified lockfile-pinned pg 8.23.1 | Installed package and lockfile |
| `npm.cmd run db:migrate` | 0 each | 3 applied on primary, 0 on rerun, 3 applied on fresh secondary | 02-migrate-clean.log, 03-migrate-repeat.log, 04-migrate-fresh.log |
| `npm.cmd run db:seed` | 0 each | 927 rows in each database and unchanged counts on rerun | 05-seed-clean.log, 06-seed-repeat.log, 07-seed-fresh.log |
| `python scripts/generate_seed.py` | 0 | 11 generated files | Manifest |
| `npm.cmd run test:fixtures` | 0 | 9 passed, including a clean independent regeneration | 08-fixture-tests.log |
| `npm.cmd run test:integration` | 0 twice | 11 Node test results per database, including 10 named checks | 09-integration-swiftship_phase01_test.log, 09-integration-swiftship_phase01_repeat_test.log |
| `npm.cmd run typecheck` | 0 | Strict TypeScript and generated route declarations | 10-typecheck.log |
| `npm.cmd run lint -- --max-warnings=0` | 0 | Zero warnings and errors | 11-lint.log |
| `npm.cmd test` | 0 | 5 unit tests passed | 12-unit.log |
| `npm.cmd run build` | 0 | Next.js production build and prerendering | 13-build.log |
| `npm.cmd run test:e2e` with `PLAYWRIGHT_CHANNEL=chrome` | 0 | 5 foundation cases passed at four widths and for keyboard 404 recovery | 14-browser.log |
| `npm.cmd run db:generate -- --check` | 0 | All 11 committed outputs reproduce | 15-reproduce.log |
| `git diff --check` and `git diff --cached --check` | 0 | No whitespace errors | 16-git-security.log |
| `git grep --cached -I -q -E` credential patterns and `rg -q --glob '*.js' <patterns> .next/static` | 1 each | Expected no-match status. Secret paths also verified excluded. | 16-git-security.log |

The raw artifacts are in the desktop workspace evidence directory `phase-01`. That directory is outside the repository. Generated database login material is local operational state and is excluded from shared verification artifacts.

## Acceptance gates

| # | Gate | Result |
|---|---|---|
| 1 | Real disposable PostgreSQL database | PASS |
| 2 | Clean migration execution and rerun | PASS |
| 3 | Required tables and constraints | PASS |
| 4 | Session-scoped identifiers and relationships | PASS |
| 5 | Orphan retention | PASS |
| 6 | Exact monetary storage | PASS |
| 7 | At least 120 unique valid ERP fixtures | PASS |
| 8 | At least 600 unique valid tracking fixtures | PASS |
| 9 | At least 150 unique valid billing fixtures | PASS |
| 10 | Four mandatory source fault categories | PASS |
| 11 | Additional faults and financial boundary fixtures | PASS |
| 12 | Deterministic generation | PASS |
| 13 | Manifest and checksums | PASS |
| 14 | Storage for four reconciliation categories | PASS |
| 15 | Raw evidence, quarantine and replay contracts | PASS |
| 16 | Real PostgreSQL integration tests executed | PASS |
| 17 | Phase 00 regression checks | PASS |
| 18 | Database privileges and credential exclusions | PASS |
| 19 | Phase 02 handoff available | PASS |
| 20 | Known limitations recorded | PASS |

**Phase 01 PASS.** This covers A1, the fixture side of A2 and the database storage prerequisites for A2–A4. P02 owns the parser, atomic ingestion, same-batch replay, measured quarantine and application-level session checks. P03 owns SQL calculations, allocations, financial totals and rankings. Hosted Supabase grants, network/TLS settings and pooler scope behavior remain future integration checks. The [handoff](../phase-02-handoff.md) captures the contract and exact prerequisites.
