# SwiftShip Control Tower

A logistics revenue assurance workspace for reconciling synthetic ERP orders, carrier tracking and billing records. The public landing page opens the Control Tower, where operators can inspect SQL-derived KPIs, exceptions, source data and communication drafts.

[Open the live demo](https://swiftship-flax.vercel.app/) · [Go straight to the dashboard](https://swiftship-flax.vercel.app/overview)

The public app uses synthetic shipments and starts an anonymous demo session. See the [hosted acceptance results](docs/evidence/phase-06.md) for the verified financial baseline and deployment details.

In Data Health, inspect and replay a quarantined record or run the controlled dirty-feed simulation. Open an exception to approve a dispute, escalate, or resolve it with a reason and an audit trail. [Verified workflows and financial evidence](docs/evidence/phase-07.md)

## Local development

Use Node 24.14.1 and npm 11.11.0. A clean checkout uses the committed lockfile.

```sh
npm ci
npm run dev
```

Open http://localhost:3000 for the landing page or http://localhost:3000/overview for direct access to the demo. The Control Tower requires the server-side restricted DATABASE_URL and APP_ORIGIN=http://localhost:3000. Visitors initialize an anonymous scoped session from the app.

| Command | Scope |
|---|---|
| `npm run typecheck` | Generate App Router types and run strict TypeScript |
| `npm run lint` | Next.js and TypeScript ESLint rules |
| `npm test` | Vitest boundary contracts |
| `npm run build` / `npm start` | Build and start production output |
| `npx playwright install chromium` then `npm run test:e2e` | Browser tests against the built app |
| `npm run db:migrate` | Apply timestamped SQL and verify checksums of applied files |
| `npm run db:seed` | Import clean canonical fixtures into an isolated test database |
| `npm run db:generate`, `npm run test:fixtures` | Generate or independently verify the committed synthetic fixtures |
| `npm run test:integration` | Execute real PostgreSQL catalog, integrity, privilege and seed checks |
| `npm run verify:finance` | Compare captured SQL evidence with the independent Decimal verifier |

In Windows PowerShell, use `npm.cmd` / `npx.cmd` if script execution policy blocks the PowerShell shims. A locally installed Chrome can run the suite with `PLAYWRIGHT_CHANNEL=chrome`.

## PostgreSQL development and test setup

Use a dedicated PostgreSQL 17 instance or database. Phase 01 was verified on PostgreSQL 17.12. Create an empty database ending in `_test` with an administrator or migration user that can create a private schema, `btree_gist` and the restricted group role. On a local native or container server, use your PostgreSQL administration tool to create `swiftship_phase01_test`. Bind a disposable instance to loopback and use SCRAM authentication. A local setup needs no Supabase account.

In PowerShell, enter the private connection URL without echoing it:

```powershell
$env:TEST_DATABASE_URL = Read-Host -MaskInput 'Dedicated PostgreSQL test URL'
Remove-Item Env:DIRECT_DATABASE_URL -ErrorAction SilentlyContinue
npm.cmd run db:migrate
npm.cmd run db:migrate
npm.cmd run db:generate -- --check
npm.cmd run test:fixtures
npm.cmd run db:seed
npm.cmd run db:seed
npm.cmd run test:integration
```

The first migration command applies pending SQL and the second verifies stored checksums. The first seed command creates a reserved canonical test session and the second verifies the same counts. It does not parse the messy baseline feeds. The integration suite also exercises two isolated session scopes and rolls its test rows back. For migrations only, a separately authorized connection can be supplied as `DIRECT_DATABASE_URL`. This variable takes precedence for `db:migrate`, and the seed and integration commands require `TEST_DATABASE_URL`. Never run the fixture seed in a shared or production database.

The checked-in [manifest](data/seeds/manifest.json) records source counts and checksums. For exact fixture inputs and remaining ingestion work, see [the dataset guide](data/README.md) and [Phase 02 handoff](docs/phase-02-handoff.md).

## Engineering

- [Assignment traceability](01_ASSIGNMENT_TRACEABILITY.md) · [Acceptance matrix](09_TEST_ACCEPTANCE_MATRIX.md)
- [Database](docs/architecture/database.md) · [API](docs/architecture/api.md) · [Financial policy](05_FINANCIAL_RULES.md) · [Security](docs/architecture/security.md)
- [Ownership and merge order](docs/architecture/ownership.md) · [Phase decisions](docs/decisions/0001-phase-00.md) · [Status](STATUS_TRACKER.md)
- [Design brief](08_UI_UX_SPEC.md) · [Evidence log](ANTI_ICE_LOG.md)

Financial results will use PostgreSQL and versioned demo assumptions. Keep original inputs traceable, preserve valid orphans and make repeated ingestion safe. The applicant will personally author the customer handover once verified evidence is available.

## Phase 02 ingestion verification

Provide separate TEST_DATABASE_URL (owner) and INGESTION_TEST_DATABASE_URL (restricted runtime) for the same disposable PostgreSQL database ending in _test. Load policy only using npm run db:policy. Run npm run test:ingestion against the real messy feed service and npm run build followed by npm run test:ingestion:api for production HTTP acceptance. Use the restricted DATABASE_URL and canonical APP_ORIGIN for normal application operation. The Phase 01 canonical db:seed command remains a distinct database storage test.

See [Phase 03 handoff](docs/phase-03-handoff.md) and [Phase 02 decisions](docs/decisions/0003-phase-02.md).

### Windows filesystem

Next.js 16.5.3 encountered junction creation and route readlink errors on the E: exFAT volume once server-side PostgreSQL routes were introduced. Use an NTFS checkout for development and production build verification on this machine. The supported webpack build mode is pinned in the repository scripts. The Phase 02 NTFS source copy is independently checked against the original workspace and installed with npm ci. Linux CI and hosted deployment remain separate checks.

## Phase 03 financial verification

Run npm run db:migrate against the migration owner, then npm run test:finance with the same isolated test database and separate owner/runtime URLs from Phase 02. Set SWIFTSHIP_PHASE03_EVIDENCE_FILE to a local destination to capture SQL results. Run npm run verify:finance -- <evidence-file> for the independent Decimal oracle. Runtime reconciliation occurs inside successful ingestion transactions. All amounts are synthetic and policy-versioned. See [actual local SQL results](docs/evidence/phase-03.md), [Phase 04 handoff](docs/phase-04-handoff.md) and [frontend handoff](docs/frontend-finance-handoff.md).

## Phase 04 diagnosis and communications

GET /api/exceptions/[id]/communications returns source-grounded diagnoses and appropriate deterministic ready-to-copy drafts in the current synthetic demo scope. Run npm run test:communications with distinct disposable PostgreSQL owner/runtime URLs. Set SWIFTSHIP_PHASE04_EVIDENCE_FILE to capture actual generated results. The test validates ranked cases, source evidence, exact financial values, mismatch rejection, changed ledger response and scope. No LLM or external mail service is required. See [Phase 05 handoff](docs/phase-05-handoff.md) and [factual evidence export](docs/evidence/phase-04-handover-facts.json).

## Phase 05 workspace and verification

The workspace starts at /overview. Exception investigation is linked from the searchable /exceptions workspace. /data-health contains source imports, the baseline replay check and quarantine. See the [design system](docs/architecture/frontend-design.md), [verification results](docs/evidence/phase-05.md) and [Phase 06 integration handoff](docs/phase-06-handoff.md).

For live browser checks, set DATABASE_URL to the restricted test runtime and APP_ORIGIN to http://127.0.0.1:3100 before npm run test:e2e. Use the authorized disposable database after migrations and npm run db:policy. Set SWIFTSHIP_CAPTURE_EVIDENCE=1 to capture browser screenshots. Foundation CI provisions its own PostgreSQL service for this workflow.

## Deployment and acceptance

Use the [deployment runbook](docs/architecture/deployment.md) for free-tier Supabase and Vercel setup, TLS and separate migration and runtime credentials. See [Phase 06 evidence](docs/evidence/phase-06.md) for local results and release status. The applicant uses the [factual handover evidence](docs/evidence/phase-04-handover-facts.json) when writing the required personal handover.

## Phase 08 independent release verification

Read the [independent audit](docs/evidence/phase-08.md) for observed hosted financial, ingestion, diagnosis, workflow, browser and security results and the [structured evidence](docs/evidence/phase-08-hosted.json). The repository and live demo are available. The applicant-owned handover and submission remain separate required steps.
