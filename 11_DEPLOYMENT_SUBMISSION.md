# Deployment and submission runbook

## Scope
Public GitHub + Vercel-hosted Next.js + Supabase PostgreSQL. Target zero spend; confirm available free-tier quotas and account access yourself before provisioning. Do not promise uptime or free-tier limits without checking provider settings. No evaluator login, no API key supplied by evaluator. Personal credentials stay private; service-role key is server-only.

## Local setup
Lead implements and documents exact runnable commands, package versions, lockfile, migration and seed commands in README. Proposed scripts: `npm ci`, `npm run dev`, `npm run typecheck`, `npm run lint`, `npm run test`, `npm run test:integration`, `npm run test:e2e`, `npm run build`, `npm run db:migrate`, `npm run db:seed`, `npm run verify:finance`. These are required script intentions, not existing commands; lead must ensure actual names work or update docs. Use existing machine Node version compatible with chosen Next.js version, avoid unverified upgrades. Environment template includes variable names only (e.g. server-side Supabase URL, server credential, session signing secret if needed). Use development and production DBs/migrations distinctly; never run destructive reset on production.

## Deployment sequence
1. Initialize repository; check git diff and secret scan. Verify public repo intended; keep original assignment PDF private unless permission.
2. Create/configure Supabase project in user account if needed, apply reviewed migrations through approved CLI/SQL path, confirm unique constraints and scoped policies. Seed demo via scoped bootstrap; no real data.
3. Set Vercel project from GitHub branch; set server-only env vars manually or approved integration. No secret in NEXT_PUBLIC_* or client assets. Use environment-specific values. Deploy tested commit; verify migration version and DB connection.
4. Open live app in incognito, no account/API key. Test all mandatory routes and source evidence. Use two isolated sessions to check no data leakage. Verify simulator/replay/actions only if claimed; inspect database after checks.
5. Document actual public URLs, deployed commit SHA, deployment timestamp and caveats. Avoid fabricated deployment badges or success. If provider access blocks you, report exact error, ask user for specific action, and preserve functional local build. If needed use another assignment-accepted hosting under explicit plan and retest.
6. Run latest release gates after any code/migration change. Check README and user-authored handover render in GitHub. Link real walkthrough only after video verified public.

## README essentials
At top: product, verified live link, actual video (if recorded/uploaded), synthetic demo notice. Include problem, setup, source data counts, architecture, SQL policy/FX, financial output supported by evidence, test commands/outcomes, user-authored CUSTOMER_HANDOVER.md link, limitations and demo workflows. Do not claim actual $18k saved, real integrations, all tests or recovered cash if not verified.

## Submission checklist (user)
- Deadline Thu 31 Dec 2026, 12:00 PM IST. Aim 10:30 AM. Both links public without sign-in.
- Confirm final branch/main has latest tested commit and no outstanding unmerged changes. Open GitHub in incognito.
- Open deployed URL in incognito; run small mandatory demo with fresh session.
- Check CUSTOMER_HANDOVER.md is **personally authored** by user, 1–2 pages, plain English, accurate.
- Check walkthrough link if claimed and length 2–3 minutes.
- Open submission form from AntBox recruitment email, signed in with KIIT email, enter exact public GitHub and live links, submit before noon.
- Keep actual form confirmation/receipt privately. Do not claim submission based on an open form. No need to send credentials to coding agents.

## Rollback / contingency
If deployment broken, first check build logs/env names/migration status, not random refactors. Restore last verified commit where supported and retest. If a stretch feature fails, disable its visible action and disclose; preserve mandatory. If UI polish consumes time, consolidate optional pages. No fake proof or placeholder live link.
