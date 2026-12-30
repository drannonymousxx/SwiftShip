"use client";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { ArrowUpRight, CircleHelp } from "lucide-react";
import { useRef, useState } from "react";
import { type Filters } from "@/lib/contracts/base";
import { overviewSchema } from "@/lib/contracts/reconciliation";
import { OverviewCharts } from "./overview-charts";
import { ExceptionTable, FilterBar, label, money, Pending, query, useResource, utc } from "./shared";

function Breakdown({ title, rows, group }: { title: string; rows: { key: string; cents: string }[]; group?: "carrier" }) {
  const total = rows.reduce((sum, row) => sum + BigInt(row.cents), 0n);
  return <section className="panel"><h2>{title}</h2>{rows.length ? <ul className="bars" data-group={group}>{rows.map(row =>
    <li key={row.key} data-key={row.key}><div><span>{label(row.key)}</span><strong>{money(row.cents)}</strong></div><div className="track" aria-hidden><i style={{ width: (total ? Number(BigInt(row.cents) * 1000n / total) / 10 : 0) + "%" }} /></div></li>
  )}</ul> : <p>No exposure in this selection.</p>}</section>;
}
export function OverviewWorkspace() {
  const [filters, change] = useState<Filters>({});
  const { data, error, reload } = useResource("/api/overview" + query(filters), overviewSchema);
  const method = useRef<HTMLDialogElement>(null);
  return <>
    <div className="overview-tools"><h1 className="sr-only">Overview</h1><FilterBar filters={filters} change={change} />
      <button className="control" onClick={() => method.current?.showModal()}><CircleHelp aria-hidden /> Methodology</button></div>
    <dialog ref={method} className="modal"><h2>Financial methodology</h2><p>Exposure combines synthetic SLA penalties, disputable charges and modeled operating costs. Values are normalized to USD by PostgreSQL under the session’s policy.</p><p>SLA uses eligible non-cancelled orders in the analysis window. Exception type filters do not change the SLA population. Open quarantine is scoped to the full session.</p><form method="dialog"><button className="control solid">Close</button></form></dialog>
    {!data ? <Pending error={error} retry={reload} /> : <>
      <div className="metrics">{[
        ["Total financial exposure", money(data.totalAtRiskCents), "USD · modeled and disputable"],
        ["SLA breach rate", data.sla.ratePercent === null ? "—" : data.sla.ratePercent + "%", data.sla.breached + " of " + data.sla.eligible + " eligible orders"],
        ["Billing overcharges", money(data.overchargeCents), data.overchargeCount == null ? "Disputable billing exposure" : data.overchargeCount + " billing exceptions"],
        ["Open quarantine", String(data.quarantineOpen), "Across the demo session"],
      ].map(([title,value,note]) => <Card className="metric" key={title}><h2>{title}</h2><strong>{value}</strong><p>{note}</p></Card>)}</div>
      <p className="window">Analysis window <time>{utc(data.windowStart)}</time> to <time>{utc(data.asOf)}</time></p>
      <div className="efferd-grid">
        <OverviewCharts daily={data.daily ?? []} classes={data.byClass} />
      </div>
      <div className="efferd-grid efferd-lower">
        <Breakdown title="Exposure by carrier" rows={data.byCarrier} group="carrier" />
        <section className="panel recovery-panel"><h2>Recovery priorities</h2><ol className="lines">{data.topFixes.map(item => <li key={item.key}><div>{label(item.key)}<small>{item.contributorCount} contributing exceptions</small></div><strong>{money(item.cents)}</strong></li>)}</ol>{!data.topFixes.length && <p>No recovery priorities in this selection.</p>}</section>
        <section className="panel exception-panel"><div className="section-heading"><h2>Highest-impact exceptions</h2><Link className="row-link" href={"/exceptions" + query(filters)}>View all <ArrowUpRight aria-hidden /></Link></div><ExceptionTable items={data.topExceptions} /></section>
      </div>
      <div className="insights overview-secondary">
        <Breakdown title="Exposure by exception" rows={data.byType} />
        <section className="panel"><h2>SLA performance by tier</h2><ul className="lines">{data.slaByTier?.map(row => <li key={row.tier}><div>{label(row.tier)}<small>{row.breached} of {row.eligible} breached</small></div><strong>{row.ratePercent === null ? "—" : row.ratePercent + "%"}</strong></li>)}</ul>{!data.slaByTier?.length && <p>No eligible orders.</p>}</section>
      </div>
    </>}
  </>;
}
