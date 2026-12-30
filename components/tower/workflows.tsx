"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import type { ZodType, infer as Infer } from "zod";
import { type ExceptionSummary } from "@/lib/contracts/reconciliation";
import {
  actionBodySchema, auditSchema, repairContextSchema, replaySchema, simulationSchema, validationSchema,
} from "@/lib/contracts/operations";
import { label, money, parseReply, Pending, useResource, utc } from "./shared";

function useOperation() {
  const retry = useRef<{ body: string; path: string; key: string } | null>(null);
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit<T>(path: string, input: unknown, schema: ZodType<T>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    const body = JSON.stringify(input);
    const key = retry.current?.body === body && retry.current.path === path ? retry.current.key : crypto.randomUUID();
    retry.current = { path, key, body };
    try {
      const response = await fetch(path, {
        method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body,
      });
      const output = await parseReply(response, schema);
      retry.current = null;
      return output;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The operation could not be completed.");
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }
  return { pending, error, submit };
}

export function DirtyFeed({ onRefresh }: { onRefresh: () => void }) {
  const mutation = useOperation();
  const [result, setResult] = useState<Infer<typeof simulationSchema>>();
  async function simulate() {
    const next = await mutation.submit("/api/demo/simulate", { scenario: "dirty-feed-v1" }, simulationSchema);
    if (next) {
      setResult(next);
      onRefresh();
    }
  }
  return <section className="workflow-block">
    <div className="section-heading">
      <div><h2>Dirty feed simulation</h2><p>Run a synthetic ERP and tracking import through your demo session.</p></div>
      <button className="control" onClick={simulate} disabled={mutation.pending}>
        {mutation.pending ? "Processing feed…" : "Simulate Dirty Feed"}
      </button>
    </div>
    {mutation.error && <p role="alert">{mutation.error}</p>}
    {result && <>
      <p role="status">Simulation complete. {result.batch.received} received, {result.batch.inserted} accepted,
        {" "}{result.batch.exactDuplicates} exact duplicate, {result.batch.quarantined} quarantined
        {" "}({result.batch.conflictingDuplicates} conflicting duplicate).</p>
      {result.batch.aliasMappings.map(mapping =>
        <p key={mapping.from}>Schema mapping <code>{mapping.from}</code> → <code>{mapping.to}</code> ({mapping.count})</p>)}
      <p>Exposure {money(result.beforeCents)} → {money(result.afterCents)} ({money(result.deltaCents)} change)</p>
      {result.createdExceptions.length > 0 && <ul className="lines">{result.createdExceptions.map(row =>
        <li key={row.id}><Link className="row-link" href={"/exceptions/" + row.id}>{row.orderRef} · {label(row.type)}</Link>
          <strong>{money(row.cents)}</strong></li>)}</ul>}
    </>}
  </section>;
}

export function QuarantineEditor({ id, field, onRefresh }: { id: string; field: string | null; onRefresh: () => void }) {
  const path = "/api/quarantine/" + id + "/replay";
  const context = useResource(path, repairContextSchema);
  const mutation = useOperation();
  const [selection, setSelection] = useState("");
  const [edits, setEdits] = useState<Record<string, string | null>>({});
  const [validated, setValidated] = useState(false);
  const [notice, setNotice] = useState("");
  const data = context.data;
  if (!data) return <Pending retry={context.reload} error={context.error} />;

  const selected = selection || (field && data.allowedFields.includes(field) ? field : data.allowedFields[0]);
  const value = selected && Object.hasOwn(edits, selected) ? edits[selected] : selected ? data.fields[selected] : undefined;
  function edit(name: string, next: string | null) {
    setEdits(current => ({ ...current, [name]: next }));
    setValidated(false);
    setNotice("");
  }
  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await mutation.submit(path, { correction: edits, validateOnly: true }, validationSchema);
    setValidated(result?.valid === true);
    if (result) setNotice(result.valid ? "Validation passed. Replay also checks for duplicates."
      : `${result.issue.code} · ${result.issue.fieldPath ?? "Record"} · ${result.issue.reason}`);
  }
  async function replay() {
    const result = await mutation.submit(path, { correction: edits }, replaySchema);
    if (!result) return;
    setValidated(false);
    setNotice(result.status === "ACCEPTED"
      ? `Correction accepted. ${result.batch.inserted} new records. Original evidence retained.`
      : `Correction rejected. ${result.issue.code} · ${result.issue.fieldPath ?? "Record"} · ${result.issue.reason}`);
    context.reload();
    onRefresh();
  }
  return <div className="workflow-block">
    <h3>Correct and replay</h3>
    {data.editable && <form className="workflow-form" onSubmit={validate}>
      <label>Field to correct
        <select disabled={mutation.pending} value={selected ?? ""} onChange={e => setSelection(e.target.value)}>
          {data.allowedFields.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <label>Corrected value
        <input disabled={mutation.pending} value={value ?? ""} maxLength={512} onChange={e => { if (selected) edit(selected, e.target.value); }} />
      </label>
      <div className="workflow-controls">
        <button className="control" type="button" disabled={!selected || mutation.pending} onClick={() => { if (selected) edit(selected, null); }}>Remove field</button>
        <button className="control" disabled={!Object.keys(edits).length || mutation.pending}>Validate correction</button>
        <button className="control solid" type="button" onClick={replay} disabled={!Object.keys(edits).length || mutation.pending}>
          {validated ? "Replay correction" : "Validate and replay"}
        </button>
      </div>
      {Object.keys(edits).length > 0 && <p>Edited fields {Object.keys(edits).join(", ")}</p>}
    </form>}
    {notice && <p role="status">{notice}</p>}
    {mutation.error && <p role="alert">{mutation.error}</p>}
    {data.attempts.length > 0 && <ol className="timeline" aria-label="Replay history">{data.attempts.map(attempt =>
      <li key={attempt.attemptId}><strong>{label(attempt.status)}</strong> · {utc(attempt.occurredAt)}
        {attempt.issue && <p>{attempt.issue.code} · {attempt.issue.fieldPath ?? "Record"} · {attempt.issue.reason}</p>}
        <Link className="row-link" href={"/api/raw/" + attempt.correctedRawId} target="_blank" rel="noreferrer">Correction source evidence</Link>
      </li>)}</ol>}
  </div>;
}

const auditHistorySchema = auditSchema.array();
type Status = ExceptionSummary["status"];
type Action = Infer<typeof actionBodySchema>["action"];
const options: { action: Action; name: string; next: Status }[] = [
  { action: "APPROVE_DISPUTE", name: "Approve Dispute", next: "DISPUTE_APPROVED" },
  { action: "ESCALATE", name: "Escalate", next: "ESCALATED" },
  { action: "MARK_RESOLVED", name: "Mark Resolved", next: "RESOLVED" },
];

export function ExceptionActions({ exception, status, onStatus }: {
  exception: ExceptionSummary; status: Status; onStatus: (status: Status) => void;
}) {
  const path = "/api/exceptions/" + exception.id + "/actions";
  const history = useResource(path, auditHistorySchema);
  const mutation = useOperation();
  const [reason, setReason] = useState("");
  const [selected, setSelected] = useState<typeof options[number]>();
  const [notice, setNotice] = useState("");
  const recordedStatus = history.data?.[0]?.status ?? status;
  function allowed(option: typeof options[number]) {
    if (recordedStatus === "RESOLVED" || recordedStatus === option.next) return false;
    if (option.action === "MARK_RESOLVED") return true;
    return exception.active && (option.action !== "APPROVE_DISPUTE"
      || (exception.impactClasses.includes("DISPUTABLE_CHARGE") && exception.impactCents !== "0"));
  }
  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !allowed(selected)) return;
    const result = await mutation.submit(path, { action: selected.action, expectedStatus: recordedStatus, reason }, auditSchema);
    if (result) {
      onStatus(result.status);
      history.reload();
      setNotice(`State updated to ${label(result.status)}.`);
      setSelected(undefined);
      setReason("");
    }
  }
  return <section className="panel investigation-panel">
    <div className="section-heading"><h2>Operational actions</h2><strong>{label(recordedStatus)}</strong></div>
    <p>These actions update the case workflow. Confirmed recovery requires settlement evidence.</p>
    <div className="workflow-controls">{options.map(option =>
      <button key={option.action} className="control" disabled={mutation.pending || !allowed(option)}
        aria-pressed={selected?.action === option.action} onClick={() => {setSelected(option);setNotice("");}}>
        {option.name}
      </button>)}</div>
    {selected && <form className="workflow-form" onSubmit={apply}>
      <label>Reason for {selected.name.toLowerCase()}
        <textarea disabled={mutation.pending} value={reason} maxLength={500} rows={3} required onChange={e => setReason(e.target.value)} />
      </label>
      <div className="workflow-controls">
        <button className="control solid" disabled={mutation.pending || !reason.trim()} type="submit">Confirm {selected.name.toLowerCase()}</button>
        <button className="control" type="button" disabled={mutation.pending} onClick={() => setSelected(undefined)}>Cancel</button>
      </div>
    </form>}
    {notice && <p role="status">{notice}</p>}
    {mutation.error && <p role="alert">{mutation.error} <button className="row-link" onClick={history.reload}>Refresh history</button></p>}
    <h3>Audit history</h3>
    {history.data ? history.data.length ? <ol className="timeline" aria-label="Exception audit history">
      {history.data.map(entry => <li key={entry.id}>
        <strong>{label(entry.action)}</strong> · {label(entry.previousStatus)} → {label(entry.status)}
        <small>Demo operator · {utc(entry.occurredAt)}</small><p>{entry.reason}</p>
      </li>)}
    </ol> : <p>No actions recorded.</p> : <Pending retry={history.reload} error={history.error} />}
  </section>;
}
