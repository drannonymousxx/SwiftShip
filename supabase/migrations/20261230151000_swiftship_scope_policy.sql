CREATE SCHEMA swiftship;
REVOKE ALL ON SCHEMA swiftship FROM PUBLIC;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
SET LOCAL search_path = swiftship, pg_catalog, extensions;

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'swiftship_runtime') THEN
    CREATE ROLE swiftship_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;

  IF EXISTS (
    SELECT FROM pg_roles
    WHERE rolname = 'swiftship_runtime'
      AND (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls)
  ) OR EXISTS (
    SELECT FROM pg_auth_members
    WHERE member = 'swiftship_runtime'::regrole
  ) THEN
    RAISE EXCEPTION 'swiftship_runtime must be an unprivileged group role without parent memberships';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA swiftship TO swiftship_runtime;
ALTER DEFAULT PRIVILEGES IN SCHEMA swiftship REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

CREATE DOMAIN source_ref AS text
  CHECK (char_length(VALUE) BETWEEN 1 AND 128 AND VALUE !~ '^[[:space:]]|[[:space:]]$');
CREATE DOMAIN carrier_code AS text CHECK (VALUE ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$');
CREATE DOMAIN digest256 AS bytea CHECK (octet_length(VALUE) = 32);
-- Preserve the numeric(20,6) range without its implicit scale rounding.
CREATE DOMAIN original_amount AS numeric
  CHECK (VALUE >= 0 AND VALUE < 100000000000000 AND scale(VALUE) <= 6);
CREATE DOMAIN fx_ratio AS numeric
  CHECK (VALUE > 0 AND VALUE < 1000000 AND scale(VALUE) <= 8);

CREATE TYPE source_system AS ENUM ('erp', 'tracking', 'billing');
CREATE TYPE currency_code AS ENUM ('USD', 'EUR', 'GBP');
CREATE TYPE customer_tier AS ENUM ('ENTERPRISE', 'STANDARD', 'UNKNOWN');

CREATE TABLE policy_versions (
  policy_version text PRIMARY KEY CHECK (length(btrim(policy_version)) > 0),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  policy_origin text NOT NULL CHECK (policy_origin = 'SYNTHETIC_DEMO'),
  billing_tolerance_floor_cents bigint NOT NULL CHECK (billing_tolerance_floor_cents >= 0),
  billing_tolerance_bps integer NOT NULL CHECK (billing_tolerance_bps BETWEEN 0 AND 10000),
  stalled_after_seconds integer NOT NULL CHECK (stalled_after_seconds > 0),
  stalled_handling_cents bigint NOT NULL CHECK (stalled_handling_cents >= 0),
  orphan_handling_cents bigint NOT NULL CHECK (orphan_handling_cents >= 0)
);
CREATE INDEX policy_versions_effective_idx ON policy_versions(effective_from);

CREATE TABLE sla_policies (
  policy_version text NOT NULL REFERENCES policy_versions,
  tier customer_tier NOT NULL CHECK (tier <> 'UNKNOWN'),
  penalty_bps integer NOT NULL CHECK (penalty_bps BETWEEN 0 AND 10000),
  PRIMARY KEY (policy_version, tier)
);

CREATE TABLE fx_rates (
  policy_version text NOT NULL REFERENCES policy_versions,
  currency currency_code NOT NULL,
  rate_to_usd fx_ratio NOT NULL,
  PRIMARY KEY (policy_version, currency)
);

CREATE TABLE carrier_contracts (
  policy_version text NOT NULL,
  carrier carrier_code NOT NULL CHECK (carrier <> 'UNKNOWN'),
  tier customer_tier NOT NULL CHECK (tier <> 'UNKNOWN'),
  currency currency_code NOT NULL,
  expected_rate original_amount NOT NULL,
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  PRIMARY KEY (policy_version, carrier, tier, effective_from),
  FOREIGN KEY (policy_version, currency) REFERENCES fx_rates,
  CONSTRAINT carrier_contracts_disjoint EXCLUDE USING gist (
    policy_version WITH =,
    (carrier::text) WITH =,
    tier WITH =,
    tstzrange(effective_from, effective_to, '[)') WITH &&
  )
);

CREATE TABLE demo_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_digest digest256 NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
  analysis_window_start timestamptz NOT NULL,
  as_of timestamptz NOT NULL CHECK (as_of >= analysis_window_start),
  seed_version text NOT NULL CHECK (length(btrim(seed_version)) > 0),
  policy_version text NOT NULL REFERENCES policy_versions,
  bootstrap_state text NOT NULL DEFAULT 'PENDING' CHECK (bootstrap_state IN ('PENDING', 'READY')),
  snapshot_revision bigint NOT NULL DEFAULT 0 CHECK (snapshot_revision >= 0),
  mutation_count integer NOT NULL DEFAULT 0 CHECK (mutation_count >= 0),
  mutation_window_started_at timestamptz,
  mutation_window_count integer NOT NULL DEFAULT 0 CHECK (mutation_window_count >= 0),
  UNIQUE (id, policy_version)
);
CREATE INDEX demo_sessions_expiry_idx ON demo_sessions(expires_at);

CREATE FUNCTION current_session_id() RETURNS uuid
LANGUAGE sql STABLE
SET search_path = pg_catalog
AS $$ SELECT nullif(current_setting('swiftship.session_id', true), '')::uuid $$;
REVOKE ALL ON FUNCTION current_session_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION current_session_id() TO swiftship_runtime;
GRANT SELECT ON policy_versions, sla_policies, fx_rates, carrier_contracts TO swiftship_runtime;

ALTER TABLE demo_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY session_read ON demo_sessions FOR SELECT TO swiftship_runtime
  USING (id = current_session_id());
CREATE POLICY session_progress ON demo_sessions FOR UPDATE TO swiftship_runtime
  USING (id = current_session_id()) WITH CHECK (id = current_session_id());
GRANT SELECT (id, created_at, expires_at, analysis_window_start, as_of, seed_version,
  policy_version, bootstrap_state, snapshot_revision, mutation_count, mutation_window_started_at,
  mutation_window_count) ON demo_sessions TO swiftship_runtime;
GRANT UPDATE (bootstrap_state, snapshot_revision, mutation_count, mutation_window_started_at,
  mutation_window_count) ON demo_sessions TO swiftship_runtime;
