ALTER TABLE swiftship.demo_sessions
  ADD COLUMN client_digest swiftship.digest256;
CREATE INDEX demo_sessions_client_hour_idx
  ON swiftship.demo_sessions (client_digest, created_at);
CREATE INDEX ingestion_batches_fingerprint_idx
  ON swiftship.ingestion_batches (session_id, source, fingerprint)
  WHERE status = 'COMPLETE' AND purpose = 'INGEST';

CREATE FUNCTION swiftship.resolve_demo_session(token bytea) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT id FROM swiftship.demo_sessions
  WHERE token_digest = token AND expires_at > statement_timestamp() AND bootstrap_state = 'READY'
$$;

CREATE FUNCTION swiftship.create_demo_session(token bytea, client_key bytea) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  created uuid;
  at_time timestamptz;
BEGIN
  IF token IS NULL OR client_key IS NULL OR octet_length(token) <> 32 OR octet_length(client_key) <> 32 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid demo capability metadata';
  END IF;
  PERFORM pg_advisory_xact_lock(1414090053, 102);
  at_time := clock_timestamp();
  IF (SELECT count(*) FROM swiftship.demo_sessions WHERE expires_at > at_time) >= 500 OR
     (SELECT count(*) FROM swiftship.demo_sessions
      WHERE client_digest = client_key AND created_at > at_time - interval '1 hour') >= 6 THEN
    RETURN NULL;
  END IF;

  INSERT INTO swiftship.demo_sessions (
    token_digest, client_digest, created_at, expires_at, analysis_window_start, as_of,
    seed_version, policy_version
  ) VALUES (
    token, client_key, at_time, at_time + interval '24 hours',
    '2026-11-30T00:00:00Z', '2026-12-30T00:00:00Z', 'swiftship-seed-v1', 'swiftship-demo-v1'
  ) RETURNING id INTO created;
  RETURN created;
END
$$;

REVOKE ALL ON FUNCTION swiftship.resolve_demo_session(bytea) FROM PUBLIC;
REVOKE ALL ON FUNCTION swiftship.create_demo_session(bytea, bytea) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION swiftship.resolve_demo_session(bytea) TO swiftship_runtime;
GRANT EXECUTE ON FUNCTION swiftship.create_demo_session(bytea, bytea) TO swiftship_runtime;
