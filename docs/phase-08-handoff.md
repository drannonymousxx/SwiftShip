# Phase 08 independent QA handoff

Use fresh anonymous sessions against the exact Vercel production revision reported in the Phase 07 evidence. Use the established isolated PostgreSQL database for exhaustive local tests. The public demo limits new sessions per client, so do not run repeated fresh-session suites in parallel.

1. Verify the untouched baseline from the public dashboard. Compare all four KPIs and 108 ledger items to the Phase 06 hosted baseline.
2. In a different session, open SS-BAD-CARRIER in Data Health. Inspect the original and validation reason, retain one failed repair and replay a valid carrier correction. Reopen the item and compare raw provenance and attempt history.
3. Simulate Dirty Feed once. Inspect the batch source counts, accepted alias and new exception links. Replay with the same idempotency key in the API suite and compare exposure and normalized counts.
4. From a disputable exception, approve with a reason, escalate, then resolve. Confirm persisted history after a refresh. Verify another session cannot read or act on those records and that workflow state does not imply settlement.
5. Repeat keyboard and 375 px checks, then review mandatory email drafts, source evidence, filtered KPIs and ingestion history. The deterministic diagnosis and finance engine remain the source of truth.

Run with SWIFTSHIP_PUBLIC_URL set to the existing canonical HTTPS origin:

~~~powershell
npm.cmd exec -- playwright test --config playwright.workflows.config.ts
npm.cmd run test:e2e -- --workers=1
~~~

The walkthrough should use observed synthetic facts and show the original versus corrected evidence. The applicant owns the handover, optional recorded walkthrough and submission. Review presence and factual coverage separately from technical acceptance.
