SET LOCAL search_path = swiftship, pg_catalog;

-- All views run with the invoking restricted role and use the transaction-local scope.
CREATE VIEW finance_clock WITH (security_invoker = true) AS
SELECT s.id AS session_id,s.as_of,s.analysis_window_start,s.policy_version,
 p.billing_tolerance_floor_cents,p.billing_tolerance_bps,p.stalled_after_seconds,
 p.stalled_handling_cents,p.orphan_handling_cents
FROM demo_sessions s JOIN policy_versions p USING (policy_version)
WHERE s.id=current_session_id();

CREATE FUNCTION usd_cents(amount numeric, rate numeric) RETURNS bigint
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path=pg_catalog
AS $$ SELECT round(amount * rate * 100)::bigint $$;
REVOKE ALL ON FUNCTION usd_cents(numeric,numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION usd_cents(numeric,numeric) TO swiftship_runtime;

CREATE VIEW finance_orders WITH (security_invoker = true) AS
SELECT o.*,c.as_of,c.analysis_window_start,c.policy_version,
 usd_cents(o.order_value,f.rate_to_usd) AS value_cents,
 CASE WHEN o.contracted_rate IS NOT NULL THEN usd_cents(o.contracted_rate,cf.rate_to_usd)
      ELSE usd_cents(contract.expected_rate,pf.rate_to_usd) END AS contracted_cents
FROM finance_clock c JOIN orders o USING(session_id)
JOIN raw_records r ON (r.session_id,r.id)=(o.session_id,o.raw_id) AND r.available_at<=c.as_of
LEFT JOIN fx_rates f ON f.policy_version=c.policy_version AND f.currency=o.currency
LEFT JOIN fx_rates cf ON cf.policy_version=c.policy_version AND cf.currency=o.contracted_currency
LEFT JOIN carrier_contracts contract ON contract.policy_version=c.policy_version AND contract.carrier=o.carrier
 AND contract.tier=o.tier AND o.promised_end>=contract.effective_from AND o.promised_end<contract.effective_to
LEFT JOIN fx_rates pf ON pf.policy_version=c.policy_version AND pf.currency=contract.currency
WHERE o.promised_end BETWEEN c.analysis_window_start AND c.as_of;

CREATE VIEW finance_tracking WITH (security_invoker = true) AS
SELECT t.* FROM finance_clock c JOIN tracking_events t USING(session_id)
JOIN raw_records r ON (r.session_id,r.id)=(t.session_id,t.raw_id)
WHERE t.event_at<=c.as_of AND r.available_at<=c.as_of;

CREATE VIEW finance_timeline WITH (security_invoker = true) AS
SELECT session_id,order_ref,
 min(event_at) FILTER (WHERE status='Delivered') AS delivered_at,
 max(event_at) AS latest_at,
 (array_agg(status ORDER BY event_at DESC,event_ref DESC))[1] AS latest_status,
 (array_agg(carrier ORDER BY event_at DESC,event_ref DESC))[1] AS latest_carrier,
 array_agg(raw_id ORDER BY event_at,event_ref) AS tracking_raw_ids
FROM finance_tracking GROUP BY session_id,order_ref;

CREATE VIEW finance_invoices WITH (security_invoker = true) AS
SELECT i.*,usd_cents(i.amount,f.rate_to_usd) AS cents
FROM finance_clock c JOIN invoices i USING(session_id)
JOIN raw_records r ON (r.session_id,r.id)=(i.session_id,i.raw_id)
JOIN fx_rates f ON f.policy_version=c.policy_version AND f.currency=i.currency
WHERE i.billed_at BETWEEN c.analysis_window_start AND c.as_of AND r.available_at<=c.as_of;

-- Each posted credit has at most one charge owner: explicit valid target, otherwise primary in its exact group.
CREATE VIEW finance_charges WITH (security_invoker = true) AS
WITH charges AS (
 SELECT i.*,row_number() OVER(PARTITION BY session_id,order_ref,carrier,charge_ref ORDER BY billed_at,invoice_ref) AS group_position
 FROM finance_invoices i WHERE kind='CHARGE'
), allocated AS (
 SELECT credit.raw_id,credit.cents, target.invoice_ref,target.session_id
 FROM finance_invoices credit JOIN charges target ON
 (target.session_id,target.order_ref,target.carrier,target.charge_ref)=(credit.session_id,credit.order_ref,credit.carrier,credit.charge_ref)
 AND ((credit.applies_to_invoice_ref IS NOT NULL AND target.invoice_ref=credit.applies_to_invoice_ref)
 OR (credit.applies_to_invoice_ref IS NULL AND target.group_position=1))
 WHERE credit.kind='POSTED_CREDIT'
), credits AS (
 SELECT session_id,invoice_ref,sum(cents) AS posted_cents,array_agg(raw_id ORDER BY raw_id) AS raw_ids
 FROM allocated GROUP BY session_id,invoice_ref
)
SELECT q.*,coalesce(credits.posted_cents,0)::numeric AS posted_cents,
 greatest(0,q.cents-coalesce(credits.posted_cents,0))::bigint AS net_cents,
 ARRAY[q.raw_id] || coalesce(credits.raw_ids,ARRAY[]::uuid[]) AS charge_evidence
FROM charges q LEFT JOIN credits USING(session_id,invoice_ref);

-- One finding per economic billing charge; one primary contract allocation per matched order.
CREATE VIEW finance_billing_findings WITH (security_invoker = true) AS
WITH ranked AS (
 SELECT q.*,o.id AS order_id,o.carrier AS erp_carrier,o.tier,o.status AS order_status,o.duplicate_of_order_ref,
 o.contracted_cents,o.raw_id AS order_raw_id,
 row_number() OVER(PARTITION BY q.session_id,q.order_ref ORDER BY
   (q.carrier=o.carrier) DESC NULLS LAST,q.billed_at,q.invoice_ref) AS order_position,
 c.billing_tolerance_floor_cents,c.billing_tolerance_bps
 FROM finance_charges q JOIN finance_clock c USING(session_id)
 LEFT JOIN finance_orders o USING(session_id,order_ref)
), classified AS (
 SELECT *,
 CASE WHEN order_id IS NULL THEN 'ORPHAN_BILLING'
      WHEN order_status='CANCELLED' THEN 'CANCELLED_SHIPMENT'
      WHEN duplicate_of_order_ref IS NOT NULL THEN 'DUPLICATE_SHIPMENT'
      WHEN group_position>1 OR duplicate_of_invoice_ref IS NOT NULL THEN 'DUPLICATE_CHARGE'
      WHEN carrier<>erp_carrier OR order_position>1 THEN 'UNSUPPORTED_CHARGE'
      WHEN contracted_cents IS NULL THEN 'MISSING_CONTRACT'
      WHEN net_cents-contracted_cents>greatest(billing_tolerance_floor_cents,
           round(contracted_cents::numeric*billing_tolerance_bps/10000)) THEN 'RATE_EXCESS'
 END AS subtype
 FROM ranked
)
SELECT session_id,order_ref,order_id,carrier,coalesce(tier,'UNKNOWN') AS tier,invoice_ref,
 subtype,CASE WHEN subtype='ORPHAN_BILLING' OR subtype IN ('CANCELLED_SHIPMENT','DUPLICATE_SHIPMENT','DUPLICATE_CHARGE','UNSUPPORTED_CHARGE') THEN net_cents
              WHEN subtype='RATE_EXCESS' THEN net_cents-contracted_cents ELSE 0 END AS impact_cents,
 charge_evidence || CASE WHEN order_raw_id IS NULL THEN ARRAY[]::uuid[] ELSE ARRAY[order_raw_id] END AS evidence,
 contracted_cents,net_cents
FROM classified WHERE subtype IS NOT NULL;

-- A single operational conflict finding per reference, all conflicting evidence retained.
CREATE VIEW finance_conflicts WITH (security_invoker = true) AS
WITH facts AS (
 SELECT t.session_id,t.order_ref,t.raw_id,t.carrier,'ORPHAN_TRACKING' AS cause
 FROM finance_tracking t LEFT JOIN finance_orders o USING(session_id,order_ref) WHERE o.id IS NULL
 UNION ALL
 SELECT t.session_id,t.order_ref,t.raw_id,t.carrier,'STATUS_CONFLICT'
 FROM finance_tracking t JOIN finance_orders o USING(session_id,order_ref)
 JOIN finance_timeline l USING(session_id,order_ref)
 WHERE (o.status='CANCELLED' AND t.status='Delivered')
    OR (l.delivered_at IS NOT NULL AND t.event_at>l.delivered_at AND t.status<>'Delivered')
 UNION ALL
 SELECT r.session_id,coalesce(t.order_ref,i.order_ref,o.order_ref),r.id,
 coalesce(t.carrier,i.carrier,o.carrier,'UNKNOWN'),'DUPLICATE_CONFLICT'
 FROM finance_clock c JOIN raw_records r USING(session_id)
 LEFT JOIN finance_tracking t ON t.session_id=r.session_id AND t.event_ref=r.source_ref AND r.source='tracking'
 LEFT JOIN finance_invoices i ON i.session_id=r.session_id AND i.invoice_ref=r.source_ref AND r.source='billing'
 LEFT JOIN finance_orders o ON o.session_id=r.session_id AND o.order_ref=r.source_ref AND r.source='erp'
 WHERE r.outcome='CONFLICTING_DUPLICATE' AND r.available_at<=c.as_of
 AND coalesce(t.order_ref,i.order_ref,o.order_ref) IS NOT NULL
 UNION ALL
 SELECT i.session_id,i.order_ref,i.raw_id,i.carrier,'CREDIT_TARGET_CONFLICT'
 FROM finance_invoices i WHERE i.kind='POSTED_CREDIT' AND NOT EXISTS (
  SELECT FROM finance_charges q WHERE (q.session_id,q.order_ref,q.carrier,q.charge_ref)=(i.session_id,i.order_ref,i.carrier,i.charge_ref)
   AND (q.invoice_ref=i.applies_to_invoice_ref OR (i.applies_to_invoice_ref IS NULL AND q.group_position=1))
 )
), grouped AS (
 SELECT session_id,order_ref,array_agg(DISTINCT raw_id ORDER BY raw_id) evidence,
 CASE WHEN count(DISTINCT carrier)=1 THEN min(carrier::text) ELSE 'UNKNOWN' END AS carrier,
 string_agg(DISTINCT cause,', ' ORDER BY cause) AS causes
 FROM facts GROUP BY session_id,order_ref
)
SELECT g.session_id,g.order_ref,o.id AS order_id,coalesce(o.carrier::text,g.carrier) AS carrier,
 coalesce(o.tier,'UNKNOWN') AS tier,g.causes,
 g.evidence || coalesce(l.tracking_raw_ids,ARRAY[]::uuid[]) ||
 CASE WHEN o.raw_id IS NULL THEN ARRAY[]::uuid[] ELSE ARRAY[o.raw_id] END AS evidence
FROM grouped g LEFT JOIN finance_orders o USING(session_id,order_ref)
LEFT JOIN finance_timeline l USING(session_id,order_ref);

CREATE VIEW finance_candidates WITH (security_invoker = true) AS
WITH sla AS (
 SELECT o.session_id,o.order_ref,o.id AS order_id,o.carrier::text AS carrier,o.tier,
 'SLA_BREACH'::exception_type AS type,'DEADLINE'::text AS subtype,''::text AS discriminator,
 coalesce(round(o.value_cents::numeric*p.penalty_bps/10000)::bigint,0) AS cents,
 'CONTRACTUAL_PENALTY'::impact_class AS class,
 (CASE WHEN o.tier='ENTERPRISE' THEN 'ENTERPRISE_SLA' WHEN o.tier='STANDARD' THEN 'STANDARD_SLA' ELSE 'DATA_REPAIR' END)::fix_group AS fix,
 'SLA:'||o.order_ref AS impact_key,'SLA_TIER_BPS'::text AS formula,
 CASE WHEN l.delivered_at IS NULL THEN 'Undelivered past promised deadline.' ELSE 'Earliest delivery occurred after promised deadline.' END AS explanation,
 ARRAY[o.raw_id]||coalesce(l.tracking_raw_ids,ARRAY[]::uuid[]) AS evidence
 FROM finance_orders o LEFT JOIN finance_timeline l USING(session_id,order_ref)
 LEFT JOIN sla_policies p ON p.policy_version=o.policy_version AND p.tier=o.tier
 WHERE o.status<>'CANCELLED' AND (l.delivered_at>o.promised_end OR(l.delivered_at IS NULL AND o.as_of>o.promised_end))
), stall AS (
 SELECT o.session_id,o.order_ref,o.id AS order_id,o.carrier::text AS carrier,o.tier,
 'STALLED_SHIPMENT'::exception_type AS type,'TRACKING_GAP'::text AS subtype,''::text AS discriminator,
 c.stalled_handling_cents AS cents,'MODELED_OPERATING_COST'::impact_class AS class,
 'TRACKING_INCIDENT'::fix_group AS fix,'HANDLING:'||o.order_ref AS impact_key,'STALL_RESERVE'::text AS formula,
 'In transit beyond the configured tracking update threshold.' AS explanation,
 ARRAY[o.raw_id]||l.tracking_raw_ids AS evidence
 FROM finance_orders o JOIN finance_timeline l USING(session_id,order_ref) JOIN finance_clock c USING(session_id)
 WHERE o.status<>'CANCELLED' AND l.delivered_at IS NULL
 AND l.latest_status IN ('PickedUp','InTransit','Delayed','OutForDelivery')
 AND o.as_of-l.latest_at>make_interval(secs=>c.stalled_after_seconds)
), bill AS (
 SELECT b.session_id,b.order_ref,b.order_id,b.carrier::text,b.tier,
 CASE WHEN b.subtype IN ('ORPHAN_BILLING','MISSING_CONTRACT') THEN 'ORPHAN_CONFLICT' ELSE 'BILLING_OVERCHARGE' END::exception_type,
 b.subtype,b.invoice_ref::text AS discriminator,b.impact_cents,
 CASE WHEN b.subtype='MISSING_CONTRACT' THEN 'MODELED_OPERATING_COST' ELSE 'DISPUTABLE_CHARGE' END::impact_class,
 CASE WHEN b.subtype='ORPHAN_BILLING' THEN 'ORPHAN_BILLING' WHEN b.subtype='RATE_EXCESS' THEN 'CONTRACT_BILLING'
      WHEN b.subtype='MISSING_CONTRACT' THEN 'DATA_REPAIR' ELSE 'UNSUPPORTED_SHIPMENT_BILLING' END::fix_group,
 'BILL:'||b.invoice_ref,b.subtype,
 CASE b.subtype WHEN 'RATE_EXCESS' THEN 'Net charge less contracted rate exceeds tolerance; full excess is disputable.'
 WHEN 'ORPHAN_BILLING' THEN 'Invoice has no matching eligible ERP order; net unsupported charge.'
 WHEN 'MISSING_CONTRACT' THEN 'Contracted rate unavailable; no financial estimate attributed.'
 ELSE 'Unsupported shipment or secondary charge; net of allocated posted credits.' END,
 b.evidence
 FROM finance_billing_findings b
), conflict AS (
 SELECT g.session_id,g.order_ref,g.order_id,g.carrier,g.tier,'ORPHAN_CONFLICT'::exception_type,
 'SOURCE_CONFLICT'::text,''::text,
 CASE WHEN EXISTS(SELECT FROM stall s WHERE s.session_id=g.session_id AND s.order_ref=g.order_ref)
 OR EXISTS(SELECT FROM finance_billing_findings b WHERE b.session_id=g.session_id AND b.order_ref=g.order_ref AND b.subtype='ORPHAN_BILLING' AND b.impact_cents>0)
 THEN 0 ELSE c.orphan_handling_cents END,
 'MODELED_OPERATING_COST'::impact_class,'DATA_REPAIR'::fix_group,
 'CONFLICT:'||g.order_ref,'CONFLICT_RESERVE'::text,
 'Investigate source evidence: '||g.causes||'. Shared exposure is attributed only once.',g.evidence
 FROM finance_conflicts g JOIN finance_clock c USING(session_id)
)
SELECT * FROM sla UNION ALL SELECT * FROM stall UNION ALL SELECT * FROM bill UNION ALL SELECT * FROM conflict;

GRANT SELECT ON finance_clock,finance_orders,finance_tracking,finance_timeline,finance_invoices,
 finance_charges,finance_billing_findings,finance_conflicts,finance_candidates TO swiftship_runtime;
GRANT INSERT,UPDATE ON exceptions,financial_impacts TO swiftship_runtime;
GRANT INSERT ON exception_evidence,impact_evidence TO swiftship_runtime;

-- Lock the scope, retain historical identities/status and monotonically extend evidence.
CREATE FUNCTION reconcile_current_session() RETURNS void
LANGUAGE plpgsql SET search_path=swiftship,pg_catalog
AS $$
DECLARE sid uuid := current_session_id();
BEGIN
 IF sid IS NULL THEN RAISE EXCEPTION 'Reconciliation requires a bound session' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM demo_sessions WHERE id=sid AND expires_at>clock_timestamp() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invalid reconciliation scope' USING ERRCODE='42501'; END IF;
 UPDATE exceptions SET active=false WHERE session_id=sid AND active;
 UPDATE financial_impacts SET active=false WHERE session_id=sid AND active;
 INSERT INTO exceptions(session_id,id,type,subtype,discriminator,order_ref,order_id,carrier,tier,detected_at)
 SELECT a.session_id,md5(jsonb_build_array(a.session_id,a.type,a.order_ref,a.subtype,a.discriminator)::text)::uuid,
 a.type,a.subtype,a.discriminator,a.order_ref,a.order_id,a.carrier,a.tier,c.as_of
 FROM finance_candidates a JOIN finance_clock c USING(session_id)
 ON CONFLICT(session_id,type,order_ref,subtype,discriminator) DO UPDATE SET
 active=true,order_id=excluded.order_id,carrier=excluded.carrier,tier=excluded.tier;
 INSERT INTO financial_impacts(session_id,impact_key,exception_id,class,usd_cents,policy_version,formula_key,fix_group,explanation)
 SELECT a.session_id,a.impact_key,e.id,a.class,a.cents,c.policy_version,a.formula,a.fix,a.explanation
 FROM finance_candidates a JOIN finance_clock c USING(session_id)
 JOIN exceptions e ON (e.session_id,e.type,e.order_ref,e.subtype,e.discriminator)=(a.session_id,a.type,a.order_ref,a.subtype,a.discriminator)
 ON CONFLICT(session_id,impact_key) DO UPDATE SET active=true,exception_id=excluded.exception_id,
 usd_cents=excluded.usd_cents,class=excluded.class,policy_version=excluded.policy_version,
 formula_key=excluded.formula_key,fix_group=excluded.fix_group,explanation=excluded.explanation;
 INSERT INTO exception_evidence(session_id,exception_id,raw_id)
 SELECT a.session_id,e.id,u.raw_id FROM finance_candidates a JOIN exceptions e
 ON (e.session_id,e.type,e.order_ref,e.subtype,e.discriminator)=(a.session_id,a.type,a.order_ref,a.subtype,a.discriminator)
 CROSS JOIN LATERAL unnest(a.evidence) u(raw_id)
 ON CONFLICT DO NOTHING;
 INSERT INTO impact_evidence(session_id,impact_key,raw_id)
 SELECT a.session_id,a.impact_key,u.raw_id FROM finance_candidates a CROSS JOIN LATERAL unnest(a.evidence) u(raw_id)
 ON CONFLICT DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION reconcile_current_session() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reconcile_current_session() TO swiftship_runtime;
