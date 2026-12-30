SET LOCAL search_path=swiftship,pg_catalog;
-- Materialize once and preserve the original transaction and timeout boundaries.
CREATE OR REPLACE FUNCTION reconcile_current_session() RETURNS void
LANGUAGE plpgsql SET search_path=swiftship,pg_catalog SET jit=off
AS $$
DECLARE sid uuid := current_session_id();
BEGIN
 IF sid IS NULL THEN RAISE EXCEPTION 'Reconciliation requires a bound session' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM demo_sessions WHERE id=sid AND expires_at>clock_timestamp() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invalid reconciliation scope' USING ERRCODE='42501'; END IF;
 UPDATE exceptions SET active=false WHERE session_id=sid AND active;
 UPDATE financial_impacts SET active=false WHERE session_id=sid AND active;
 WITH candidates AS MATERIALIZED (SELECT * FROM finance_candidates),
 saved AS (
  INSERT INTO exceptions(session_id,id,type,subtype,discriminator,order_ref,order_id,carrier,tier,detected_at)
  SELECT a.session_id,md5(jsonb_build_array(a.session_id,a.type,a.order_ref,a.subtype,a.discriminator)::text)::uuid,
    a.type,a.subtype,a.discriminator,a.order_ref,a.order_id,a.carrier,a.tier,c.as_of
  FROM candidates a JOIN finance_clock c USING(session_id)
  ON CONFLICT(session_id,type,order_ref,subtype,discriminator) DO UPDATE SET
    active=true,order_id=excluded.order_id,carrier=excluded.carrier,tier=excluded.tier
  RETURNING session_id,id,type,order_ref,subtype,discriminator
 ), attributed AS (
  SELECT a.*,e.id AS exception_id FROM candidates a JOIN saved e
    ON (e.session_id,e.type,e.order_ref,e.subtype,e.discriminator)=(a.session_id,a.type,a.order_ref,a.subtype,a.discriminator)
 ), ledger AS (
  INSERT INTO financial_impacts(session_id,impact_key,exception_id,class,usd_cents,policy_version,formula_key,fix_group,explanation)
  SELECT a.session_id,a.impact_key,a.exception_id,a.class,a.cents,c.policy_version,a.formula,a.fix,a.explanation
  FROM attributed a JOIN finance_clock c USING(session_id)
  ON CONFLICT(session_id,impact_key) DO UPDATE SET active=true,exception_id=excluded.exception_id,
    usd_cents=excluded.usd_cents,class=excluded.class,policy_version=excluded.policy_version,
    formula_key=excluded.formula_key,fix_group=excluded.fix_group,explanation=excluded.explanation
  RETURNING session_id,impact_key
 ), evidence AS (
  INSERT INTO exception_evidence(session_id,exception_id,raw_id)
  SELECT a.session_id,a.exception_id,u.raw_id FROM attributed a CROSS JOIN LATERAL unnest(a.evidence) u(raw_id)
  ON CONFLICT DO NOTHING RETURNING 1
 )
 INSERT INTO impact_evidence(session_id,impact_key,raw_id)
 SELECT a.session_id,a.impact_key,u.raw_id FROM attributed a JOIN ledger l USING(session_id,impact_key)
 CROSS JOIN LATERAL unnest(a.evidence) u(raw_id) ON CONFLICT DO NOTHING;
END $$;

REVOKE UPDATE ON exceptions FROM swiftship_runtime;
GRANT UPDATE(active,order_id,carrier,tier) ON exceptions TO swiftship_runtime;
