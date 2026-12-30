# Phase 00 evidence

## Source inspection

The original AntBox Forward Deployed Engineer Assignment was found locally outside the workspace and all three pages were read. The extracted PDF checksum is `a8cdb1f49499e8f9008697ddccdb9b09894b05364da0e0fc0f4830086313e8eb`. The private source remains outside the public-ready tree. The initial project inventory was 21 Markdown files, no Git repository and no dependency or application files.

All 17 named documents were read through their final sections:

1. 00_START_HERE.md
2. AGENTS.md
3. 01_ASSIGNMENT_TRACEABILITY.md
4. 02_PRODUCT_SPEC.md
5. 03_ARCHITECTURE_CONTRACTS.md
6. 04_DATA_MODEL_AND_SEED.md
7. 05_FINANCIAL_RULES.md
8. 06_PHASE_PLAN.md
9. 07_AGENT_PROMPTS.md
10. 08_UI_UX_SPEC.md
11. 09_TEST_ACCEPTANCE_MATRIX.md
12. ANTI_ICE_LOG.md
13. STATUS_TRACKER.md
14. 11_DEPLOYMENT_SUBMISSION.md
15. 12_HUMAN_HANDOVER_WORKSHEET.md
16. 13_INTERVIEW_WALKTHROUGH.md
17. 14_REPO_STRUCTURE_CODE_BUDGET.md

AGENTS (2).md was read in full. AGENTS (3).md is byte-identical to AGENTS (2).md. The two numbered start/prompt copies are byte-identical to their canonical files. All four extra files remain on disk. Root AGENTS.md now includes the engineering rules and original design guidance, with the owner-specified authority order. The assignment maps to 31 unique traceability rows. PDF text extraction covered every page including figures, rubric labels and tables. The machine had no Poppler renderer on PATH.

## Skill inspection

| Skill | Use or applicability |
|---|---|
| pdf | Three-page assignment text extraction and inspection |
| design-taste-frontend | Original dashboard direction and rendered review; no marketing page pattern |
| ui-ux-pro-max | Offline logistics operations dashboard query; dense application shell, keyboard focus, readable figures and consistent states |
| awesome-claude-design-reference | Phase 05 pattern research and original design rather than transplanting a brand system |
| design-motion-principles | Phase 05 motion restraint and reduced-motion behavior; P00 shell uses static UI |
| shadcn-ui | Source-owned UI primitives, theme tokens, aliases and focus behavior |
| computer-use | Windows browser capability; automated browser acceptance uses Playwright at this phase |
| security-audit | Defensive security blueprint and later trust-boundary review |
| react:components | Stitch-to-React conversion only. No Stitch artifacts in this project |
| schema-specialist | Schema.org metadata. It provides no PostgreSQL engineering rules |
| agent-readiness | First-party page retrievability audit, outside this application setup |

The local skill inventory did not identify a dedicated PostgreSQL or Supabase skill. Supabase's official connection guide and Next.js and Tailwind official setup docs were checked for the selected architecture. [Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres) · [Next.js](https://nextjs.org/docs/app/getting-started/installation) · [Tailwind](https://tailwindcss.com/docs/installation/framework-guides/nextjs)

## Implementation status

P00 owns the app shell, strict runtime/toolchain, Zod API contracts, database and security architecture and CI. P01 owns actual migrations, generation and integration tooling. P03 owns working SQL financial verification. Tests in the supplied T01–T41 matrix remain pending except where a later report explicitly identifies a tested subcondition. The initial Playwright scope tests the shell and navigation recovery, separate from the eventual T30 dashboard acceptance. Hosted CI, deployment, isolation on real stored data, rubric feature acceptance, submission and applicant handover have no Phase 00 execution evidence.

## Verified outcomes

Phase 00 passed in the Windows workspace. The runtime baseline is commit **d5495d3e5166e37a3dbcaea7e9db1dcbb190f16a** on `main`. The evidence commit changes Markdown only.

| Command | Exit | Actual result | Local artifact name |
|---|---:|---|---|
| `npm.cmd ci --no-audit --no-fund` (first attempt) | -4048 | Windows EPERM removing a previously generated Next.js dependency folder | 01-install-eperm.log |
| `npm.cmd ci --no-audit --no-fund` (new dependency directory, prefer-offline) | 0 | 399 installed packages, 361.84s | 01-install.log |
| `npm.cmd run typecheck` | 0 | Next route types and strict TypeScript, 19.44s | 02-typecheck.log |
| `npm.cmd run lint` | 0 | Zero errors, one PostCSS default-export warning before correction | 03-lint.log |
| `npm.cmd run lint -- --max-warnings=0` | 0 | Clean after naming the PostCSS export | 10-lint-corrected.log |
| `npm.cmd test` | 0 | 1 file, all 5 Vitest cases passed. Updated Vitest config extension and reran with the same 5 passing and no Vite module warning. | 04-unit.log / 11-unit-corrected.log |
| `npm.cmd run build` | 0 | Next.js 16.5.3 production compilation, type checks and static prerendering, 35.62s | 05-build.log |
| `npm.cmd run test:e2e` with `PLAYWRIGHT_CHANNEL=chrome` | 0 | 5/5 passed. Production server on loopback port 3100 served HTTP 200 at 1440, 1024, 768 and 375 px without overflow. HTTP 404 recovery link passed keyboard navigation. | 06-e2e.log, workspace-1440.png, workspace-375.png |
| `python -` (YAML and tsconfig assertions) | 0 | CI parsed, nine steps and read-only permissions checked. Strict and unchecked indexing enabled. | 07-ci-config.log |
| `python -` (lock/document/trace assertions) | 0 | All direct pins match, 17 required Markdown documents and 31 unique requirement rows present | this report |
| `git check-ignore -- <generated and credential path samples>` | 0 | Dependency caches, private PDF, real env and key paths ignored. Separate check for .env.example returned 1 as expected. | 08-git-exclusions.log |
| `git diff --cached --check` | 0 | No staged whitespace errors after trimming the three documented EOF warnings | 09-git-validation.log |
| `git grep --cached -I -q -E` (credential patterns) | 1 | No matching staged credential patterns. Sensitive/generated filenames excluded independently. | 09-git-validation.log |
| `rg -q --glob '*.js' <credential patterns> .next/static` | 1 | No matching server credential references in generated client JavaScript | 12-client-bundle.log |
| `git status --short --branch` | 0 | Baseline worktree clean on main | 13-baseline-commit.log |

The dated local Phase 00 evidence directory holds raw command logs and screenshots. I visually inspected the 1440 px and 375 px captures: headings, the wordmark and data status stayed visible and readable, with no clipped content. The test runner emitted a harmless NO_COLOR/FORCE_COLOR environment warning. A temporary clean source snapshot also installed 399 dependencies and passed strict typecheck, then was stopped after the original workspace recovered.

## Phase 00 exit checklist

| # | Gate | Status |
|---|---|---|
| 1 | Assignment PDF and all supplied Markdown inspected | PASS |
| 2 | Relevant installed skills discovered and inspected | PASS |
| 3 | Repository foundation and pinned lockfile initialized | PASS |
| 4 | Technology architecture consistent with approved stack | PASS |
| 5 | Agent/module boundaries and integration sequence documented | PASS |
| 6 | Logical database and typed API contracts documented | PASS |
| 7 | Financial calculation and attribution rules frozen | PASS |
| 8 | Public session and security boundaries defined | PASS |
| 9 | Next.js production build completed | PASS |
| 10 | Applicable foundation checks passed, including browser acceptance | PASS |
| 11 | Remaining work and unresolved runtime verification recorded | PASS |
| 12 | P01 can begin from the frozen schema, fixture and policy inputs | PASS |

## Handoff and remaining verification

- **Codex 2 / P01:** run versioned structural migrations on PostgreSQL, establish restricted roles and validate the real scopes, and generate the highest target fixture counts and manifest. Add real migration, seed and database integration commands. Docker CLI is present. PostgreSQL connectivity and migrations are NOT RUN in P00.
- **Codex 2 / P02:** implement validators, batch idempotency, raw/quarantine retention and scoped bootstrap with actual database tests. Hosted session isolation is NOT RUN.
- **Codex 3 / P03–04:** implement SQL money calculations and an independent expected-cent verifier, then validate rankings and grounded communications. Actual amounts are NOT RUN.
- **Antigravity 1 / P05:** implement the approved dashboard, using the frozen DTOs and verified source-backed labels. Preserve accessible keyboard and narrow-width behavior.
- **Lead and applicant / P06–09:** run hosted CI/deployment checks, validate the public no-login experience, complete the applicant-written handover, implement and test accepted stretch work afterward, and submit through the official form. Each is NOT RUN in P00.
- **Dependency maintenance:** ESLint 9.39.5 works with the pinned Next preset and current React plugin peer range. npm identifies ESLint 9 as unsupported. Lead owns review of an ESLint 10-compatible preset before public release. This did not prevent the installed lint checks from passing.
