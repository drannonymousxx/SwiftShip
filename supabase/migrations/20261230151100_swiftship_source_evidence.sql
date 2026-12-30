SET LOCAL search_path = swiftship, pg_catalog;

CREATE TYPE raw_outcome AS ENUM ('INSERTED', 'EXACT_DUPLICATE', 'CONFLICTING_DUPLICATE', 'QUARANTINED');
CREATE TYPE order_status AS ENUM ('OPEN', 'FULFILLED', 'CANCELLED');
CREATE TYPE tracking_status AS ENUM ('PickedUp', 'InTransit', 'Delayed', 'OutForDelivery', 'Delivered');
CREATE TYPE invoice_kind AS ENUM ('CHARGE', 'POSTED_CREDIT', 'REFUND_CLAIM');
CREATE TYPE quarantine_status AS ENUM ('OPEN', 'CORRECTED');
CREATE TYPE replay_status AS ENUM ('ACCEPTED', 'REJECTED');
CREATE TYPE mutation_operation AS ENUM ('ingest', 'replay', 'simulate', 'action');
CREATE DOMAIN request_key AS text CHECK (VALUE ~ '^[A-Za-z0-9_-]{16,128}$');

CREATE TABLE mutation_requests (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  operation mutation_operation NOT NULL,
  request_key request_key NOT NULL,
  fingerprint digest256 NOT NULL,
  result_id uuid NOT NULL,
  status text NOT NULL CHECK (status IN ('COMMITTED', 'REJECTED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (session_id, operation, request_key)
);
CREATE INDEX mutation_requests_created_idx ON mutation_requests(session_id, created_at);

CREATE TABLE ingestion_batches (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  source text NOT NULL CHECK (source IN ('erp', 'tracking', 'billing', 'baseline')),
  purpose text NOT NULL DEFAULT 'INGEST' CHECK (purpose IN ('INGEST', 'CANONICAL_BOOTSTRAP')),
  fingerprint digest256 NOT NULL,
  request_operation mutation_operation,
  request_key request_key,
  replay_of uuid CHECK (replay_of <> id),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'COMPLETE')),
  received integer NOT NULL DEFAULT 0 CHECK (received >= 0),
  inserted integer NOT NULL DEFAULT 0 CHECK (inserted >= 0),
  exact_duplicates integer NOT NULL DEFAULT 0 CHECK (exact_duplicates >= 0),
  conflicting_duplicates integer NOT NULL DEFAULT 0 CHECK (conflicting_duplicates >= 0),
  quarantined integer NOT NULL DEFAULT 0 CHECK (quarantined >= conflicting_duplicates),
  alias_mappings jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(alias_mappings) = 'array'),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz CHECK (completed_at >= started_at),
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, request_operation, request_key),
  FOREIGN KEY (session_id, replay_of) REFERENCES ingestion_batches DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (session_id, request_operation, request_key) REFERENCES mutation_requests
    DEFERRABLE INITIALLY DEFERRED,
  CHECK ((request_operation IS NULL) = (request_key IS NULL)),
  CHECK ((status = 'COMPLETE') = (completed_at IS NOT NULL)),
  CHECK (status <> 'COMPLETE' OR received::bigint = inserted::bigint + exact_duplicates + quarantined)
);
CREATE INDEX ingestion_batches_completed_idx ON ingestion_batches(session_id, completed_at DESC, id);

CREATE TABLE raw_records (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL,
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  scope text NOT NULL DEFAULT 'RECORD' CHECK (scope IN ('RECORD', 'FILE')),
  source source_system NOT NULL,
  source_ref source_ref,
  raw_text text NOT NULL,
  parsed_payload jsonb,
  payload_digest digest256 NOT NULL CHECK (payload_digest = sha256(convert_to(raw_text, 'UTF8'))),
  normalized_digest digest256,
  available_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  processed_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK (processed_at >= received_at),
  outcome raw_outcome NOT NULL,
  supersedes_raw_id uuid CHECK (supersedes_raw_id <> id),
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, batch_id, ordinal),
  UNIQUE (session_id, id, source, outcome),
  UNIQUE (session_id, id, supersedes_raw_id),
  FOREIGN KEY (session_id, batch_id) REFERENCES ingestion_batches DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (session_id, supersedes_raw_id) REFERENCES raw_records DEFERRABLE INITIALLY DEFERRED,
  CHECK ((scope = 'FILE' AND ordinal = 0 AND outcome = 'QUARANTINED') OR
         (scope = 'RECORD' AND ordinal > 0)),
  CHECK (outcome = 'QUARANTINED' OR (source_ref IS NOT NULL AND normalized_digest IS NOT NULL))
);
CREATE INDEX raw_records_source_ref_idx ON raw_records(session_id, source, source_ref);
CREATE INDEX raw_records_correction_idx ON raw_records(session_id, supersedes_raw_id)
  WHERE supersedes_raw_id IS NOT NULL;

CREATE TABLE orders (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_ref source_ref NOT NULL,
  customer_ref source_ref NOT NULL,
  tier customer_tier NOT NULL,
  carrier carrier_code NOT NULL,
  promised_start timestamptz,
  promised_end timestamptz NOT NULL,
  order_value original_amount NOT NULL,
  currency currency_code NOT NULL,
  contracted_rate original_amount,
  contracted_currency currency_code,
  status order_status NOT NULL,
  cancelled_at timestamptz,
  duplicate_of_order_ref source_ref CHECK (duplicate_of_order_ref <> order_ref),
  raw_id uuid NOT NULL,
  raw_source source_system GENERATED ALWAYS AS ('erp'::source_system) STORED,
  accepted_outcome raw_outcome GENERATED ALWAYS AS ('INSERTED'::raw_outcome) STORED,
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, order_ref),
  UNIQUE (session_id, id, order_ref),
  UNIQUE (session_id, raw_id),
  FOREIGN KEY (session_id, raw_id, raw_source, accepted_outcome) REFERENCES raw_records
    (session_id, id, source, outcome) DEFERRABLE INITIALLY DEFERRED,
  CHECK (promised_start IS NULL OR promised_start <= promised_end),
  CHECK ((contracted_rate IS NULL) = (contracted_currency IS NULL)),
  CHECK (cancelled_at IS NULL OR status = 'CANCELLED')
);
CREATE INDEX orders_reporting_idx ON orders(session_id, promised_end, carrier, tier);

CREATE TABLE tracking_events (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  event_ref source_ref NOT NULL,
  order_ref source_ref NOT NULL,
  carrier carrier_code NOT NULL,
  status tracking_status NOT NULL,
  event_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  raw_id uuid NOT NULL,
  raw_source source_system GENERATED ALWAYS AS ('tracking'::source_system) STORED,
  accepted_outcome raw_outcome GENERATED ALWAYS AS ('INSERTED'::raw_outcome) STORED,
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, event_ref),
  UNIQUE (session_id, raw_id),
  FOREIGN KEY (session_id, raw_id, raw_source, accepted_outcome) REFERENCES raw_records
    (session_id, id, source, outcome) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX tracking_events_timeline_idx ON tracking_events(session_id, order_ref, event_at, event_ref);

CREATE TABLE invoices (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  invoice_ref source_ref NOT NULL,
  order_ref source_ref NOT NULL,
  carrier carrier_code NOT NULL,
  billed_at timestamptz NOT NULL,
  charge_ref source_ref NOT NULL,
  kind invoice_kind NOT NULL,
  amount original_amount NOT NULL,
  currency currency_code NOT NULL,
  applies_to_invoice_ref source_ref CHECK (applies_to_invoice_ref <> invoice_ref),
  duplicate_of_invoice_ref source_ref CHECK (duplicate_of_invoice_ref <> invoice_ref),
  raw_id uuid NOT NULL,
  raw_source source_system GENERATED ALWAYS AS ('billing'::source_system) STORED,
  accepted_outcome raw_outcome GENERATED ALWAYS AS ('INSERTED'::raw_outcome) STORED,
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, invoice_ref),
  UNIQUE (session_id, raw_id),
  FOREIGN KEY (session_id, raw_id, raw_source, accepted_outcome) REFERENCES raw_records
    (session_id, id, source, outcome) DEFERRABLE INITIALLY DEFERRED,
  CHECK (kind <> 'CHARGE' OR applies_to_invoice_ref IS NULL),
  CHECK (kind = 'CHARGE' OR duplicate_of_invoice_ref IS NULL)
);
CREATE INDEX invoices_charge_idx ON invoices(session_id, order_ref, carrier, charge_ref, billed_at, invoice_ref);
CREATE INDEX invoices_credit_target_idx ON invoices(session_id, applies_to_invoice_ref)
  WHERE applies_to_invoice_ref IS NOT NULL;

CREATE TABLE quarantine (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  raw_id uuid NOT NULL,
  source source_system NOT NULL,
  raw_disposition raw_outcome NOT NULL CHECK (raw_disposition IN ('QUARANTINED', 'CONFLICTING_DUPLICATE')),
  error_code text NOT NULL CHECK (length(btrim(error_code)) > 0),
  field_path text,
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  status quarantine_status NOT NULL DEFAULT 'OPEN',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  resolution_attempt_id uuid,
  resolution_status replay_status GENERATED ALWAYS AS ('ACCEPTED'::replay_status) STORED,
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, raw_id),
  UNIQUE (session_id, id, raw_id),
  FOREIGN KEY (session_id, raw_id, source, raw_disposition) REFERENCES raw_records
    (session_id, id, source, outcome) DEFERRABLE INITIALLY DEFERRED,
  CHECK ((status = 'CORRECTED') = (resolution_attempt_id IS NOT NULL))
);
CREATE INDEX quarantine_queue_idx ON quarantine(session_id, status, created_at DESC, id);

CREATE TABLE replay_attempts (
  session_id uuid NOT NULL REFERENCES demo_sessions ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  quarantine_id uuid NOT NULL,
  original_raw_id uuid NOT NULL,
  corrected_raw_id uuid NOT NULL CHECK (corrected_raw_id <> original_raw_id),
  request_key request_key NOT NULL,
  operation mutation_operation GENERATED ALWAYS AS ('replay'::mutation_operation) STORED,
  status replay_status NOT NULL,
  error_code text CHECK (error_code IS NULL OR length(btrim(error_code)) > 0),
  field_path text,
  reason text CHECK (reason IS NULL OR length(btrim(reason)) > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (session_id, id),
  UNIQUE (session_id, request_key),
  UNIQUE (session_id, corrected_raw_id),
  UNIQUE (session_id, quarantine_id, id, status),
  FOREIGN KEY (session_id, quarantine_id, original_raw_id) REFERENCES quarantine (session_id, id, raw_id)
    DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (session_id, corrected_raw_id, original_raw_id)
    REFERENCES raw_records (session_id, id, supersedes_raw_id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (session_id, operation, request_key) REFERENCES mutation_requests DEFERRABLE INITIALLY DEFERRED,
  CHECK ((status = 'REJECTED' AND error_code IS NOT NULL AND reason IS NOT NULL)
      OR (status = 'ACCEPTED' AND error_code IS NULL AND field_path IS NULL AND reason IS NULL))
);
CREATE INDEX replay_attempts_history_idx ON replay_attempts(session_id, quarantine_id, created_at DESC, id);

ALTER TABLE quarantine ADD CONSTRAINT quarantine_accepted_resolution_fk
  FOREIGN KEY (session_id, id, resolution_attempt_id, resolution_status)
  REFERENCES replay_attempts (session_id, quarantine_id, id, status) DEFERRABLE INITIALLY DEFERRED;

DO $$
DECLARE
  relation regclass;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'mutation_requests'::regclass, 'ingestion_batches'::regclass, 'raw_records'::regclass,
    'orders'::regclass, 'tracking_events'::regclass, 'invoices'::regclass, 'quarantine'::regclass,
    'replay_attempts'::regclass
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

GRANT SELECT, INSERT ON mutation_requests, ingestion_batches, raw_records, orders,
  tracking_events, invoices, quarantine, replay_attempts TO swiftship_runtime;
GRANT UPDATE (status, received, inserted, exact_duplicates, conflicting_duplicates, quarantined,
  alias_mappings, completed_at) ON ingestion_batches TO swiftship_runtime;
GRANT UPDATE (status, resolution_attempt_id) ON quarantine TO swiftship_runtime;
