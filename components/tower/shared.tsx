"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import type { ZodType } from "zod";
import { demoSessionSchema } from "@/lib/contracts/operations";
import { errorSchema, type Filters } from "@/lib/contracts/base";
import type { ExceptionSummary } from "@/lib/contracts/reconciliation";

let opening: Promise<unknown> | undefined;
export async function parseReply<T>(response: Response, schema: ZodType<T>) {
  const body: unknown = await response.json();
  if (!response.ok) {
    const error = errorSchema.safeParse(body);
    throw new Error(error.success ? error.data.error.message : "The request could not be completed.");
  }
  return schema.parse(body);
}
export function bootstrap() {
  opening ??= fetch("/api/demo/session", { method: "POST", cache: "no-store" })
    .then(response => parseReply(response, demoSessionSchema)).finally(() => { opening = undefined; });
  return opening;
}
export function useResource<T>(path: string | null, schema: ZodType<T>) {
  const [attempt, reload] = useState(0);
  const key = path === null ? null : path + "#" + attempt;
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!path || !key) return;
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: "no-store" as const };
    async function run(url: string) {
      let response = await fetch(url, options);
      if (response.status === 401) {
        await bootstrap();
        response = await fetch(url, options);
      }
      return parseReply(response, schema);
    }
    run(path).then(data => { if (!controller.signal.aborted) setState({ key, data }); }, (error: Error) => {
      if (!controller.signal.aborted) setState({ key, error: error.message || "The request failed." });
    });
    return () => controller.abort();
  }, [path, key, schema]);
  return { ...(state?.key === key ? state : undefined), reload: () => reload(value => value + 1) };
}
export function Pending({ error, retry }: { error?: string; retry: () => void }) {
  return <section className="state" role={error ? "alert" : "status"}><p>{error ?? "Loading source data…"}</p>{error && <button className="control" onClick={retry}>Retry</button>}</section>;
}
export function money(cents: string | null | undefined) {
  if (cents == null) return "Unavailable";
  const amount = BigInt(cents);
  const abs = amount < 0n ? -amount : amount;
  return (amount < 0n ? "−" : "") + "$" + (abs / 100n).toLocaleString("en-US") + "." + (abs % 100n).toString().padStart(2, "0");
}
export function label(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase()).replaceAll("Sla", "SLA").replaceAll("Erp", "ERP");
}
export function utc(value: string | null | undefined) {
  return value ? value.replace("T", " ").replace(/\.0+Z$/, "Z").replace(/Z$/, " UTC") : "Unavailable";
}
export function query(values: Record<string, string | undefined>) {
  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) parameters.set(key, value);
  return parameters.size ? "?" + parameters.toString() : "";
}
const carriers = ["ALDER_LINE", "BRIDGEWAY_FREIGHT", "ORCHARD_TRANSIT", "RIVERMARK_PARCEL", "UNKNOWN"];
const tiers = ["ENTERPRISE", "STANDARD", "UNKNOWN"];
const categories = ["SLA_BREACH", "BILLING_OVERCHARGE", "STALLED_SHIPMENT", "ORPHAN_CONFLICT"];
export function FilterBar({ filters, change }: { filters: Filters; change: (filters: Filters) => void }) {
  const fields = [{ key:"carrier", title:"Carrier", options:carriers },{ key:"tier", title:"Customer tier", options:tiers },{ key:"type", title:"Exception type", options:categories }] as const;
  return <div className="filters">{fields.map(({key,title,options}) =>
    <label key={key}><span>{title}</span><select aria-label={title} value={filters[key] ?? ""} onChange={event => change({ ...filters, [key]: event.target.value || undefined })}>
      <option value="">All</option>{options.map(option => <option key={option} value={option}>{label(option)}</option>)}
    </select></label>)}{Object.values(filters).some(Boolean) && <button className="control" onClick={() => change({})}>Clear filters</button>}</div>;
}
export function ExceptionTable({ items }: { items: ExceptionSummary[] }) {
  if (!items.length) return <p className="state">No exceptions match these filters.</p>;
  return <div className="table-scroll"><Table><TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Exception</TableHead><TableHead>Carrier</TableHead><TableHead>Tier</TableHead><TableHead>Status</TableHead><TableHead>Impact</TableHead></TableRow></TableHeader><TableBody>
    {items.map(item => <TableRow key={item.id}><TableCell><Link className="row-link" href={"/exceptions/" + item.id}>{item.orderRef}<ArrowUpRight aria-hidden /></Link></TableCell><TableCell>{label(item.type)}</TableCell><TableCell>{label(item.carrier)}</TableCell><TableCell>{label(item.tier)}</TableCell><TableCell>{label(item.status)}</TableCell><TableCell className="amount">{money(item.impactCents)}</TableCell></TableRow>)}
  </TableBody></Table></div>;
}
