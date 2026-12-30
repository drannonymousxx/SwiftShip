# SwiftShip deployment runbook

Use the approved Supabase PostgreSQL project and a Vercel Hobby project connected to public GitHub repository drannonymousxx/FDEfinance. Keep the existing release account and database when available. Use the repository root, Next.js preset, Node 24, lockfile install and npm run build. Record the exact deployment revision before accepting traffic.

## Database setup

1. Open the approved Supabase project and confirm its project reference, region, plan, existing schemas, and privileges. Stop on an unexpected SwiftShip schema or migration history and reconcile it before writing.
2. Open Connect and use the direct PostgreSQL address for migrations where IPv6 is reachable. Use the session-mode shared pooler on port 5432 for migrations on an IPv4-only connection. Migration locks have session lifetime.
3. Keep the migration connection in `DIRECT_DATABASE_URL` in the operator terminal. Use this connection for both migrations and policy initialization. Add sslmode=verify-full and trust the provider CA when required. Run npm run db:migrate, npm run db:policy and npm run db:migrate again. The second migration invocation should report zero applied and verify every checksum already recorded. The [release recheck](../evidence/phase-09.md) verified ten migrations. Record the actual server version and outcome.
4. Provision a distinct LOGIN NOINHERIT role, for example swiftship_web, with a generated password and no superuser, role creation, database creation, replication, bypass RLS or schema ownership. Grant membership in swiftship_runtime so the web process can SET LOCAL ROLE inside its scoped transaction. Use password entry in the provider password field or psql's interactive password command to keep the password out of scripts and logs. Verify the role can connect with the pooler username swiftship_web.<project-ref> and the connection is TLS verified. Prefer Vercel's region near Supabase.
5. Inspect the deployed PostgreSQL grants and test two independent cookie sessions. Keep the policy initialization separate from anonymous bootstrap. Bootstrap ingests and reconciles the raw source feeds for each session. Reserve db:seed for dedicated test databases.

### Windows migration commands

On the dedicated SwiftShip dashboard, copy the session pooler hostname and download the database root certificate. Enter the database password with PowerShell's Read-Host -AsSecureString. If a Git-ignored file supplies DIRECT_DATABASE_URL, load it without exposing the URL in command arguments. Confirm the account, project reference, hostname and expected database state before applying the migration.

~~~powershell
node --env-file=.env.phase06.local scripts/db.mjs migrate
node --env-file=.env.phase06.local scripts/db.mjs policy
node --env-file=.env.phase06.local scripts/db.mjs migrate
~~~

The repository runner connects over PostgreSQL. A Supabase CLI access token is unnecessary for these commands. Remove the temporary operator file after migration and runtime setup.

## Vercel configuration

| Key | Placement | Value |
|---|---|---|
| DATABASE_URL | Production sensitive server variable | Restricted runtime login on the authorized Supabase host, with sslmode=verify-full |
| DATABASE_SSL_CA_BASE64 | Production server variable | Base64-encoded PEM root certificate from the designated Supabase project. Supply this when the runtime needs the provider CA. |
| APP_ORIGIN | Production server variable | Canonical deployed HTTPS origin, with no path or trailing slash |
| DIRECT_DATABASE_URL | Operator terminal only | Migration login |
| TEST_DATABASE_URL and INGESTION_TEST_DATABASE_URL | Disposable test terminal or CI only | Owner and restricted runtime connections |
| SWIFTSHIP_PUBLIC_URL | Acceptance terminal only | Canonical HTTPS origin |

With DATABASE_SSL_CA_BASE64, keep sslmode=verify-full on DATABASE_URL and leave SSL file parameters out of the runtime URL. The operator URL can reference the downloaded certificate using sslrootcert.

Enable Vercel system variables so the server observes VERCEL=1 and the platform-supplied client address. Confirm the chosen production domain allows anonymous visits. Keep deployment protection for other deployments according to account policy. Configure the same canonical origin that evaluators will use, then deploy that committed revision. No migration credentials are needed by the Vercel app.

## Acceptance after deployment

Set SWIFTSHIP_PUBLIC_URL in the acceptance terminal. Run the HTTPS and browser checks, then pass the hosted-finance.json file from the HTTPS test output directory to the independent verifier.

```sh
npx playwright test --config playwright.hosted.config.ts
npm run test:e2e -- --workers=1
npm run verify:finance -- <hosted-finance.json>
```

For local release checks choose a spare loopback port with SWIFTSHIP_E2E_PORT and provide the restricted test DATABASE_URL. The public-origin setting uses the hosted app directly. Capture both public URLs, build revision, cold bootstrap time, two-session isolation, replay accounting, exact SQL and Decimal financial parity, communications, and screenshots. Keep tokens and connection text out of evidence. Escalate TLS verification or pooled .role authentication errors with the provider's connection details and safe error codes.

[Supabase connection and certificate guidance](https://supabase.com/docs/guides/database/psql) · [Vercel deployment workflow](https://vercel.com/docs/deployments) · [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables)
