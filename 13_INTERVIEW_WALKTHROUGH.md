# Customer walkthrough and interview readiness

## Stretch video (2–3 minutes)
Record a real demonstration after final release; avoid fake data, edits that conceal failure, real credentials or code-only tour. Use actual computed amounts after final DB query, not placeholder numbers. Link verified public video in README.

| Time | Show / say in your own words |
|---|---|
| 0:00–0:20 | SwiftShip's three disconnected sources and financial problem; synthetic demo |
| 0:20–0:45 | Four KPI cards, exact calculated total and top-ranked recovery opportunities; distinguish modeled vs disputable |
| 0:45–1:10 | Select high-value exception, 3 source records, timestamps, rule and exact amount |
| 1:10–1:40 | If S1/S2 passing, simulate dirty feed, show batch, quarantine and successful correction/replay; otherwise show verified idempotency and quarantine |
| 1:40–2:05 | Copy grounded carrier dispute and customer update; if S3 passing approve/escalate and audit evidence |
| 2:05–2:30 | Explain personally written Day 1/30-day plan and limitations; clear next action |

Target ≤ 2:50, ≥2:00. Check audio, screen readability, link, duration and no secrets. Never claim stretch not implemented.

## Live broken-record drill (mandatory interview expectation)
Ask independent QA to create one controlled synthetic bad record without revealing fault; you debug personally.
1. Locate batch/raw record and quarantine reason.
2. Identify source ID, field path, original payload and expected schema.
3. Explain why an exact duplicate differs from conflicting payload and why orphan remains valid evidence.
4. Fix field (through editor if implemented or documented local pipeline) and replay through same validator.
5. Query counts and ledger before/after, show idempotency; verify exact data change and audit.
6. Explain real-world access/operational limitation and escalation rather than guessing.

## Questions you must answer
- What makes the pipeline idempotent? Raw occurrences vs normalized keys; transactional constraints; canonical identity.
- What happens for out-of-order events, exact duplicate and conflicting duplicate?
- Why are orphans accepted not dropped? When is a record quarantined?
- What does exact 48h mean? What about late but delivered and a contradictory status?
- How does FX/cents/rounding work? Why SQL instead of JS numbers?
- How are cancelled/duplicate bills and credits allocated? Why no duplicated exposure?
- How do top three fix groups differ from top three exception records?
- What is SLA rate denominator? How do filters affect it?
- What actual data supports customer communication? What can you not attribute?
- How does public demo session isolation work, including service-role bypass risk?
- Why is resolved not cash recovered? How would Finance prove recovery?
- What would change in real SwiftShip rollout (API contracts, auth, real contracts, data quality, incident response)?
- Which limitations remain and why did you prioritize mandatory before stretches?

Rehearse with real repo open, SQL queries, logs and live URL. Never memorize an answer contradicted by implementation.
