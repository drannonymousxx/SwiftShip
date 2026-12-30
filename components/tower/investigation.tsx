"use client";
import Link from "next/link";
import { useState } from "react";
import { communicationsSchema, exceptionDetailSchema } from "@/lib/contracts/reconciliation";
import { label, money, Pending, useResource, utc } from "./shared";

import { ExceptionActions } from "./workflows";
import type { ExceptionSummary } from "@/lib/contracts/reconciliation";

function SourceText({ raw }: { raw: string }) {
  return <details><summary>Original record</summary><pre>{raw}</pre></details>;
}
export function Investigation({ id }: { id: string }) {
  const base = "/api/exceptions/" + encodeURIComponent(id);
  const detail = useResource(base, exceptionDetailSchema);
  const communications = useResource(base + "/communications", communicationsSchema);
  const [status, setStatus] = useState<ExceptionSummary["status"]>();
  const [copyStatus, setCopyStatus] = useState("");
  const d = detail.data;
  if (!d) return <><Link className="row-link" href="/exceptions">Back to exceptions</Link><Pending error={detail.error} retry={detail.reload} /></>;
  const diagnosis = communications.data?.diagnosis;
  return <>
    <Link className="row-link" href="/exceptions">Back to exceptions</Link>
    <div className="page-heading"><div><h1>{d.exception.orderRef}</h1><p>{label(d.exception.type)} · {label(d.exception.carrier)} · {label(d.exception.tier)} · {label(status ?? d.exception.status)}</p></div><strong className="headline-amount">{money(d.exception.impactCents)}</strong></div>
    <h2 className="section-title">Source evidence</h2>
    <div className="evidence-grid">
      <section className="panel"><h2>ERP order</h2>{d.erp ? <><p>{d.erp.sourceRef} · {d.erp.status}</p><dl><dt>Promised by</dt><dd>{utc(d.erp.promisedEnd)}</dd><dt>Order value</dt><dd>{d.erp.orderValue.currency} {d.erp.orderValue.amount}</dd><dt>Contracted rate</dt><dd>{money(d.contractedCents)}</dd></dl><SourceText raw={d.erp.rawText} /></> : <p>No matching ERP order.</p>}</section>
      <section className="panel"><h2>Carrier tracking</h2>{d.tracking.length ? <ol className="timeline">{d.tracking.map(event => <li key={event.rawId}><strong>{label(event.status.replace(/([a-z])([A-Z])/g,"$1_$2"))}</strong><small>{utc(event.occurredAt)} · {event.sourceRef}</small><SourceText raw={event.rawText} /></li>)}</ol> : <p>No tracking events available.</p>}</section>
      <section className="panel"><h2>Billing records</h2>{d.billing.length ? <ul className="timeline">{d.billing.map(bill => <li key={bill.rawId}><strong>{bill.sourceRef} · {label(bill.kind)}</strong><small>{utc(bill.occurredAt)}</small><p>{bill.original.currency} {bill.original.amount} · {money(bill.usdCents)} USD</p><SourceText raw={bill.rawText} /></li>)}</ul> : <p>No billing records available.</p>}</section>
    </div>
    <section className="panel investigation-panel"><h2>Financial calculation</h2><p>Contracted {money(d.contractedCents)} · Gross invoiced {money(d.invoicedCents)}</p>
      {d.impacts.map(item => <div className="impact-line" key={item.key}><strong>{money(item.cents)} · {label(item.impactClass)}</strong><p>{item.explanation}</p><small>{item.policyVersion} · {item.formulaKey}</small></div>)}
      {d.attributedImpactOwnerId && <Link className="row-link" href={"/exceptions/" + d.attributedImpactOwnerId}>View exception with attributed exposure</Link>}
    </section>
    <ExceptionActions exception={d.exception} status={status ?? d.exception.status} onStatus={setStatus} />
    {diagnosis ? <>
      <section className="panel investigation-panel"><h2>Diagnosis</h2><p>{diagnosis.observation}</p><p>{diagnosis.calculation}</p><p>{diagnosis.comparison}</p><p>{diagnosis.concern} {diagnosis.unknownCause}</p><p><strong>{diagnosis.team}</strong> · {diagnosis.nextAction}</p>
        {diagnosis.missingEvidence.length > 0 && <p>Missing evidence · {diagnosis.missingEvidence.join(", ")}</p>}
        <p>Order-level exposure {money(diagnosis.orderExposureCents)} · Evidence verified</p>
        {diagnosis.relatedExceptions.length > 0 && <ul className="lines">{diagnosis.relatedExceptions.map(item => <li key={item.id}><Link className="row-link" href={"/exceptions/" + item.id}>{label(item.type)}</Link><strong>{money(item.impactCents)}</strong></li>)}</ul>}
      </section>
      <section className="panel investigation-panel"><h2>Communications</h2>
        {communications.data?.templates.length ? communications.data.templates.map(template => <details key={template.kind} className="draft"><summary>{label(template.kind)}</summary><p>{template.recipient}</p><strong>{template.subject}</strong><p className="draft-body">{template.body}</p><button className="control" onClick={async () => {
          try { await navigator.clipboard.writeText(template.subject + "\n\n" + template.body); setCopyStatus("Draft copied."); }
          catch { setCopyStatus("Clipboard unavailable. Select and copy the draft text."); }
        }}>Copy draft</button></details>) : <p>No draft is available for this exception.</p>}
        <p role="status">{copyStatus}</p>
      </section>
    </> : <Pending error={communications.error} retry={communications.reload} />}
  </>;
}
