SET LOCAL search_path = swiftship, pg_catalog;

CREATE TYPE exception_type AS ENUM ('SLA_BREACH', 'BILLING_OVERCHARGE', 'STALLED_SHIPMENT', 'ORPHAN_CONFLICT');
CREATE TYPE exception_status AS ENUM ('OPEN', 'DISPUTE_APPROVED', 'ESCALATED', 'RESOLVED');
CREATE TYPE impact_class AS ENUM ('CONTRACTUAL_PENALTY', 'DISPUTABLE_CHARGE', 'MODELED_OPERATING_COST');
CREATE TYPE fix_group AS ENUM (
  'CONTRACT_BILLING', 'UNSUPPORTED_SHIPMENT_BILLING', 'ENTERPRISE_SLA', 'STANDARD_SLA',
  'TRACKING_INCIDENT', 'ORPHAN_BILLING', 'DATA_REPAIR'
);
CREATE TYPE exception_action AS ENUM ('APPROVE_DISPUTE', 'MARK_RESOLVED', 'ESCALATE');

CREATE TABLE exceptions (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  type exception_type NOT NULL,
  subtype source_ref NOT NULL,
  discriminator text NOT NULL DEFAULT '',
  order_ref source_ref NOT NULL,
  order_id uuid,
  carrier carrier_code NOT NULL,
  tier customer_tier NOT NULL,
  detected_at timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT true,
  status exception_status NOT NULL DEFAULT 'OPEN',
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, type, order_ref, subtype, discriminator),
  FOREIGN KEY (session_id, order_id, order_ref) REFERENCES orders (session_id, id, order_ref)
    DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX exceptions_filters_idx ON exceptions(session_id, active, type, carrier, tier, status);
CREATE INDEX exceptions_order_idx ON exceptions(session_id, order_ref);

CREATE TABLE exception_evidence (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  exception_id uuid NOT NULL,
  raw_id uuid NOT NULL,
  PRIMARY KEY (session_id, exception_id, raw_id),
  FOREIGN KEY (session_id, exception_id) REFERENCES exceptions DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (session_id, raw_id) REFERENCES raw_records DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX exception_evidence_raw_idx ON exception_evidence(session_id, raw_id);

CREATE TABLE financial_impacts (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  impact_key text NOT NULL CHECK (length(btrim(impact_key)) > 0),
  exception_id uuid NOT NULL,
  class impact_class NOT NULL,
  usd_cents bigint NOT NULL CHECK (usd_cents >= 0),
  policy_version text NOT NULL,
  formula_key source_ref NOT NULL,
  fix_group fix_group NOT NULL,
  explanation text NOT NULL CHECK (length(btrim(explanation)) > 0),
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (session_id, impact_key),
  FOREIGN KEY (session_id, exception_id) REFERENCES exceptions DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (session_id, policy_version) REFERENCES demo_sessions (id, policy_version)
    DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX financial_impacts_exception_idx ON financial_impacts(session_id, active, exception_id);
CREATE INDEX financial_impacts_fix_idx ON financial_impacts(session_id, active, fix_group);

CREATE TABLE impact_evidence (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  impact_key text NOT NULL,
  raw_id uuid NOT NULL,
  PRIMARY KEY (session_id, impact_key, raw_id),
  FOREIGN KEY (session_id, impact_key) REFERENCES financial_impacts DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (session_id, raw_id) REFERENCES raw_records DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX impact_evidence_raw_idx ON impact_evidence(session_id, raw_id);

CREATE TABLE action_audit (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  exception_id uuid NOT NULL,
  actor_session_id uuid GENERATED ALWAYS AS (session_id) STORED,
  action exception_action NOT NULL,
  previous_status exception_status NOT NULL,
  status exception_status NOT NULL CHECK (previous_status <> status),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  request_key request_key NOT NULL,
  operation mutation_operation GENERATED ALWAYS AS ('action'::mutation_operation) STORED,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, request_key),
  FOREIGN KEY (session_id, exception_id) REFERENCES exceptions DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (session_id, operation, request_key) REFERENCES mutation_requests DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX action_audit_history_idx ON action_audit(session_id, occurred_at DESC, id);
CREATE INDEX action_audit_exception_idx ON action_audit(session_id, exception_id, occurred_at DESC, id);

DO $$
DECLARE
  relation regclass;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'exceptions'::regclass, 'exception_evidence'::regclass, 'financial_impacts'::regclass,
    'impact_evidence'::regclass, 'action_audit'::regclass
  ] LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format(
      'CREATE POLICY session_scope ON %s TO swiftship_runtime
       USING (session_id = swiftship.current_session_id()) WITH CHECK (session_id = swiftship.current_session_id())',
      relation
    );
  END LOOP;
END
$$;

GRANT SELECT ON exceptions, exception_evidence, financial_impacts, impact_evidence, action_audit TO swiftship_runtime;
