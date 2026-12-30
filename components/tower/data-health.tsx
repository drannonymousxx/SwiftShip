"use client";
import { useState } from "react";
import { batchSchema, quarantineSchema, quarantineSummarySchema, rawOccurrenceSchema } from "@/lib/contracts/operations";
import { pageSchema } from "@/lib/contracts/base";
import { label, Pending, query, useResource, utc } from "./shared";

import { DirtyFeed, QuarantineEditor } from "./workflows";

const batchesPage=pageSchema(batchSchema);
const quarantinePage=pageSchema(quarantineSummarySchema);
export function DataHealth() {
  const [view, setView]=useState<"feeds"|"quarantine">("feeds");
  const [pages,setPages]=useState<string[]>([]);
  const [record,setRecord]=useState<string>();
  const [rawId,setRawId]=useState<string>();
  const [replay,setReplay]=useState({ pending:false, message:"" });
  const suffix=query({cursor:pages.at(-1),limit:"15"});
  const feeds=useResource(view==="feeds" ? "/api/batches"+suffix : null,batchesPage);
  const quarantine=useResource(view==="quarantine" ? "/api/quarantine"+suffix : null,quarantinePage);
  const item=useResource(record ? "/api/quarantine/"+record : null,quarantineSchema);
  const raw=useResource(rawId ? "/api/raw/"+rawId : null,rawOccurrenceSchema);
  const active=view==="feeds" ? feeds : quarantine;
  const nextCursor=active.data?.nextCursor;
  async function replayBaseline() {
    setReplay({ pending:true, message:"" });
    try {
      const response=await fetch("/api/ingest", { method:"POST", headers:{ "Content-Type":"application/json", "Idempotency-Key":crypto.randomUUID() }, body:JSON.stringify({ mode:"baseline" }) });
      if (!response.ok) throw new Error("The baseline replay could not be verified. Try again.");
      const batch=batchSchema.parse(await response.json());
      const reused=response.headers.get("idempotent-replay")==="true";
      setReplay({ pending:false, message:reused ? "Replay matched the existing batch. No records were inserted by this request." : batch.inserted + " records were inserted." });
      setPages([]);
      feeds.reload();
    } catch (error) {
      setReplay({ pending:false, message:error instanceof Error ? error.message : "The baseline replay failed." });
    }
  }
  return <><div className="page-heading"><div><h1>Data Health</h1><p>Inspect source imports and the records that need attention.</p></div></div>
    <div className="segmented" role="group" aria-label="Data Health views">{(["feeds","quarantine"] as const).map(value => <button className="control" key={value} aria-pressed={view===value} onClick={() => {setView(value);setPages([]);setRecord(undefined);setRawId(undefined);}}>{value==="feeds" ? "Source feeds" : "Quarantine"}</button>)}</div>
    {view === "feeds" && <section className="panel simulation-panel"><DirtyFeed onRefresh={() => { setPages([]); feeds.reload(); }} /></section>}
    {!active.data ? <Pending error={active.error} retry={active.reload} /> : <section className="panel">
      {view==="feeds" && feeds.data && <><div className="section-heading"><h2>Ingestion history</h2><button className="control" disabled={replay.pending} onClick={replayBaseline}>{replay.pending ? "Checking replay…" : "Replay demo baseline"}</button></div>{replay.message && <p role="status">{replay.message}</p>}{feeds.data.items.length ? <div className="table-scroll"><table><thead><tr><th>Source</th><th>Completed</th><th>Received</th><th>Accepted</th><th>Exact duplicates</th><th>Conflicts</th><th>Quarantined</th></tr></thead><tbody>{feeds.data.items.map(b => <tr key={b.batchId}><td>{label(b.source)}<small>{b.batchId}</small>{b.aliasMappings.map(mapping => <small key={mapping.from}>{mapping.from} → {mapping.to} ({mapping.count})</small>)}</td><td>{utc(b.completedAt)}</td><td>{b.received}</td><td>{b.inserted}</td><td>{b.exactDuplicates}</td><td>{b.conflictingDuplicates}</td><td>{b.quarantined}{b.sourceCounts && b.sourceCounts.length > 1 && <details><summary>By source</summary><ul>{b.sourceCounts.map(source => <li key={source.source}><strong>{label(source.source)}</strong><small>{source.inserted} accepted of {source.received} · {source.exactDuplicates} exact duplicates · {source.conflictingDuplicates} conflicts · {source.quarantined} quarantined</small></li>)}</ul></details>}</td></tr>)}</tbody></table></div> : <p>No import batches.</p>}</>}
      {view==="quarantine" && quarantine.data && <><h2>Quarantined records</h2>{quarantine.data.items.length ? <div className="table-scroll"><table><thead><tr><th>Record</th><th>Source</th><th>Validation issue</th><th>Status</th></tr></thead><tbody>{quarantine.data.items.map(q => <tr key={q.id}><td><button className="row-link" onClick={() => {setRecord(q.id);setRawId(undefined);}}>{q.recordRef ?? "Unidentified record"}</button></td><td>{label(q.source)}</td><td>{q.issue.reason}<small>{q.issue.code} {q.issue.fieldPath}</small></td><td>{label(q.status)}</td></tr>)}</tbody></table></div> : <p>No quarantined records.</p>}</>}
      <div className="pagination"><button className="control" disabled={!pages.length} onClick={() => setPages(pages.slice(0,-1))}>Previous</button><span>Page {pages.length+1}</span><button className="control" disabled={!nextCursor} onClick={() => {if(nextCursor) setPages([...pages,nextCursor]);}}>Next</button></div>
    </section>}
    {record && <section className="panel investigation-panel"><div className="section-heading"><h2>Rejected payload</h2><button className="control" onClick={() => {setRecord(undefined);setRawId(undefined);}}>Close</button></div>
      {item.data ? <><p>{item.data.issue.reason} · {utc(item.data.createdAt)}</p><p>Batch {item.data.batchId}</p><pre>{item.data.raw}</pre><button className="control" onClick={() => setRawId(item.data?.rawId)}>Show provenance</button></> : <Pending error={item.error} retry={item.reload} />}
      {rawId && (raw.data ? <p>Occurrence {raw.data.ordinal} · {label(raw.data.outcome)} · SHA-256 <code>{raw.data.payloadSha256}</code></p> : <Pending error={raw.error} retry={raw.reload} />)}
      {item.data && <QuarantineEditor key={record} id={record} field={item.data.issue.fieldPath} onRefresh={() => { setPages([]); quarantine.reload(); }} />}
    </section>}</>;
}
