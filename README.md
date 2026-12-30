# SwiftShip Control Tower

SwiftShip helps logistics teams find revenue leakage by comparing what was promised in the order system, what the carrier reported, and what was billed. Finance and Operations can trace an exception to its source records, investigate a charge or a missed delivery, and record the next action.

**[Open the live Control Tower](https://swiftship-flax.vercel.app/overview)** · [Read the customer handover](swiftshift_customerhandover.md) · [Visit the landing page](https://swiftship-flax.vercel.app/)

## Explore the demo

| Where to start | What you can do |
| --- | --- |
| **Overview** | See exposure, delivery breach rates, billing overcharges, and open quarantine items. Filter by carrier, customer tier, or exception type. |
| **Exceptions** | Compare ERP orders, tracking events, and invoices. Inspect the financial calculation, review a carrier dispute or customer update draft, and approve, escalate, or resolve a case with an audit trail. |
| **Data Health** | Inspect import results and original records, correct supported fields, replay quarantined records, or run a controlled dirty-feed simulation. |

The public demo opens without sign-in or an API key. It uses synthetic shipments and contract terms in separate demo sessions. PostgreSQL calculates exposure under a versioned policy. The figures describe modeled penalties, potentially disputable charges, and estimated handling costs. A saved case action does not confirm a settlement. The app prepares drafts for review and copying. Live customer feeds, automatic outage alerts, and settlement verification would require customer integration.

## Local development

Use Node 24.14.1, npm 11.11.0, and a disposable PostgreSQL 17 database. Python 3.11 or later is needed only for fixture generation and the independent financial verifier. The [environment template](.env.example) lists the supported settings.

1. Install dependencies with `npm ci`. Create an empty local database whose name ends in `_test`, using an administrator or migration login that can create the project schema, roles, and `btree_gist` extension. A local instance does not need a Supabase account. Keep a disposable instance on loopback.
2. Set `TEST_DATABASE_URL` to the dedicated database owner connection in your terminal. Keep `DIRECT_DATABASE_URL` unset for this local setup so the scripts use the test database. Run `npm run db:migrate` and `npm run db:policy`. Run the migration command again to verify the applied checksums.
3. In an administrator `psql` session, give a separate login membership in the restricted runtime role. For a new local login:

   ```sql
   CREATE ROLE swiftship_local LOGIN NOINHERIT;
   \password swiftship_local
   GRANT swiftship_runtime TO swiftship_local;
   ```

4. Set `DATABASE_URL` to that restricted login in the terminal or an ignored `.env.local` file. Set `APP_ORIGIN=http://localhost:3000`. Run `npm run dev` and open [the local dashboard](http://localhost:3000/overview). The first visit imports the messy feeds into a new demo session.

Keep credentials out of Git. For the standalone database and integration commands, set connection variables in the terminal or load an ignored environment file explicitly. Next.js loads `.env.local` for the app.

On Windows, use `npm.cmd` and `npx.cmd` if PowerShell blocks the shims. Use an NTFS checkout if Next.js cannot create junctions or read links on exFAT.

## Architecture and verification

- **App:** Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide, and Recharts. The [design notes](docs/architecture/frontend-design.md) record the UI references and attribution.
- **Server and data:** Next.js Route Handlers, Zod validation, and PostgreSQL. See the [API contract](docs/architecture/api.md), [database architecture](docs/architecture/database.md), [security model](docs/architecture/security.md), and [financial rules](05_FINANCIAL_RULES.md).
- **Hosting:** Vercel and Supabase PostgreSQL with separate migration and runtime credentials. See the [deployment runbook](docs/architecture/deployment.md) for TLS, connection pooling, and hosted acceptance.
- **Evidence:** The [dataset guide](data/README.md) and [manifest](data/seeds/manifest.json) describe the fixtures. The [hosted baseline](docs/evidence/phase-06.md), [workflow report](docs/evidence/phase-07.md), [independent QA](docs/evidence/phase-08.md), and [release recheck](docs/evidence/phase-09.md) record observed results for their respective revisions.

| Check | Command |
| --- | --- |
| Types, lint, unit tests, and production build | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` |
| Reproducible fixtures | `npm run db:generate -- --check` and `npm run test:fixtures` |
| Database, ingestion, financial rules, and communications | `npm run test:integration`, `npm run test:ingestion`, `npm run test:finance`, `npm run test:communications` |
| Independent comparison against saved SQL output | `npm run verify:finance -- path/to/finance.json` |
| Local browser regression | Install Chromium with `npx playwright install chromium`. Build the app and run `npm run test:e2e` with the restricted `DATABASE_URL`. |

For ingestion, finance, and communications tests, provide `TEST_DATABASE_URL` and `INGESTION_TEST_DATABASE_URL` in the terminal for the same disposable `_test` database. The first uses the owner login and the second uses the restricted runtime login. With those settings, a built app can also run the HTTP suite via `npm run test:ingestion:api`. The `db:seed` command is reserved for the clean canonical fixture test. It is separate from the public demo's messy-feed bootstrap.

For local browser tests, Playwright starts the built app on `127.0.0.1:3100` by default and sets the matching `APP_ORIGIN`. Use `SWIFTSHIP_E2E_PORT` to select a free port and `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome. Set `SWIFTSHIP_CAPTURE_EVIDENCE=1` to save the browser screenshots included in the suite. CI provisions its own PostgreSQL database.

The original [engineering pack](00_START_HERE.md), [traceability matrix](01_ASSIGNMENT_TRACEABILITY.md), [acceptance matrix](09_TEST_ACCEPTANCE_MATRIX.md), [status tracker](STATUS_TRACKER.md), and [verification log](ANTI_ICE_LOG.md) document the project history.
