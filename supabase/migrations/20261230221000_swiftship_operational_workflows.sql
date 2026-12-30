SET LOCAL search_path = swiftship, pg_catalog;

-- Keep the immutable response alongside the request for a true replay.
ALTER TABLE mutation_requests ADD COLUMN result jsonb;
ALTER TABLE mutation_requests ADD CONSTRAINT mutation_simulation_result_check
  CHECK ((operation = 'simulate') = (result IS NOT NULL) AND
         (result IS NULL OR jsonb_typeof(result) = 'object'));

CREATE FUNCTION apply_exception_action(
  p_exception uuid, p_action exception_action, p_expected exception_status,
  p_reason text, p_key request_key, p_id uuid
)
RETURNS action_audit
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, swiftship
AS $$
DECLARE
  sid uuid := swiftship.current_session_id();
  target swiftship.exceptions%ROWTYPE;
  next_status swiftship.exception_status;
  entry swiftship.action_audit%ROWTYPE;
BEGIN
  SELECT * INTO target FROM swiftship.exceptions WHERE session_id = sid AND id = p_exception FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exception unavailable' USING ERRCODE = 'P0002';
  END IF;
  next_status := CASE p_action WHEN 'APPROVE_DISPUTE' THEN 'DISPUTE_APPROVED'
                            WHEN 'ESCALATE' THEN 'ESCALATED' ELSE 'RESOLVED' END;
  IF target.status IS DISTINCT FROM p_expected OR target.status IN (next_status, 'RESOLVED')
     OR (p_action <> 'MARK_RESOLVED' AND NOT target.active) THEN
    RAISE EXCEPTION 'Transition unavailable' USING ERRCODE = 'P0001';
  END IF;
  IF p_action = 'APPROVE_DISPUTE' AND NOT EXISTS (
    SELECT FROM swiftship.financial_impacts WHERE session_id = sid AND exception_id = p_exception
      AND active AND class = 'DISPUTABLE_CHARGE' AND usd_cents > 0
  ) THEN
    RAISE EXCEPTION 'No active disputable charge' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO swiftship.action_audit(session_id, id, exception_id, action, previous_status, status, reason, request_key)
    VALUES (sid, p_id, p_exception, p_action, target.status, next_status, p_reason, p_key)
    RETURNING * INTO entry;
  UPDATE swiftship.exceptions SET status = next_status WHERE session_id = sid AND id = p_exception;
  RETURN entry;
END
$$;
REVOKE ALL ON FUNCTION apply_exception_action(uuid, exception_action, exception_status, text, request_key, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION apply_exception_action(uuid, exception_action, exception_status, text, request_key, uuid)
  TO swiftship_runtime;
