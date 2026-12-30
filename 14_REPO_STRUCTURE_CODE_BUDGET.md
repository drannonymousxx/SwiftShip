# Proposed repository structure and code budget

This is a planning estimate, not assignment requirement or a measure of quality. Do not pad LOC, generate filler, or claim specific counts before implementation. Use actual `git ls-files` and a suitable LOC tool/script after build. Exclude lockfiles, build output, generated code, fixture JSON/CSV rows, vendored packages and docs from authored source LOC; report SQL/tests separately. Exact paths adapt to lead's frozen app structure.

```text
swiftship-control-tower/
  AGENTS.md
  README.md
  CUSTOMER_HANDOVER.md       # user-authored only, 1–2 pages
  .env.example               # names/placeholder descriptions only
  .gitignore
  package.json
  package-lock.json
  tsconfig.json
  app/
    layout.tsx
    page.tsx
    exceptions/page.tsx
    exceptions/[id]/page.tsx
    data-health/page.tsx
    quarantine/page.tsx
    carriers/page.tsx        # optional
    disputes/page.tsx        # stretch optional route
    audit/page.tsx           # stretch
    settings/rules/page.tsx  # may be consolidated
    api/...
  components/
    shell/
    overview/
    exceptions/
    evidence/
    data-health/
    quarantine/
    workflows/
    ui/
  lib/
    contracts/
    validation/
    ingestion/
    services/
    communications/
    db/
    demo/
  supabase/
    migrations/
    tests/
  data/
    seeds/
    manifest.json
    fixtures/
  scripts/
    generate-seed.*
    ingest-demo.*
    verify-finance.*
  tests/
    unit/
    integration/
    e2e/
  docs/
    planning/                # pack files except root AGENTS.md
    evidence/                # observed reports/query output, no secrets
    decisions/
  .github/workflows/ci.yml
```

## Approximate implementation size
| Module / ownership | Authored LOC range | Target outcome |
|---|---:|---|
| Repo/config/scripts (lead) | 150–350 | reproducible setup, checks |
| PostgreSQL schema/migrations (Codex 2) | 350–800 | scoped, provenance, constraints |
| Seed generation/ingestion (Codex 2) | 500–1,000 | deterministic/faults/idempotency |
| SQL reconciliation/ledger (Codex 3) | 400–900 | authoritative money, rules |
| APIs/services/session security (lead + assigned) | 350–750 | public demo isolation and operations |
| Diagnosis/communications (Codex 3) | 120–300 | source-grounded deterministic templates |
| Frontend core (Antigravity 1) | 800–1,600 | functional dashboard/evidence/health |
| Stretch workflow UI/service (Antigravity 2) | 400–850 | replay/simulation/audit |
| Automated tests (all/QA) | 700–1,400 | regression incl DB and browser |
| **Indicative total** | **3,770–7,950** | not a quota, not verified |

Do not overbuild. A smaller well-tested implementation wins over bloated code. The table includes tests and SQL, excludes generated UI boilerplate and data, and is only a capacity guide. Consolidate routes if necessary.

## File ownership rule
Lead owns shared contracts, lockfile, root config, merge/deploy. Data agent owns base migrations, seed and ingestion. Finance agent owns separate ordered reconciliation migrations and financial read services. UI agent owns presentation components, not money rules. Stretch agent uses designated workflow modules after mandatory gate. QA reports independent findings; no direct broad edits. Shared files modified only after lead coordination.

## Evidence output naming
Use actual generated text/JSON reports under docs/evidence/ (e.g., phase-02-ingestion.json, phase-03-finance.json, phase-08-acceptance.md). Avoid committing secrets or raw personal information. Report file paths only if files actually exist.
