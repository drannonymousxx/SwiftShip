"use client";
import { useState } from "react";
import { exceptionSummarySchema } from "@/lib/contracts/reconciliation";
import { pageSchema, type Filters } from "@/lib/contracts/base";
import { ExceptionTable, FilterBar, Pending, query, useResource } from "./shared";

const responseSchema = pageSchema(exceptionSummarySchema);
export function ExceptionsWorkspace() {
  const [initial] = useState(() => typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(location.search));
  const [filters, change] = useState<Filters>(() => Object.fromEntries(["carrier","tier","type"].flatMap(key => initial.has(key) ? [[key,initial.get(key)]] : [])));
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState("impact_desc");
  const [cursors, setCursors] = useState<string[]>([]);
  const { data, error, reload } = useResource("/api/exceptions" + query({ ...filters, q:term, sort, limit:"15", cursor:cursors.at(-1) }), responseSchema);
  function resetPage() { setCursors([]); }
  return <>
    <div className="page-heading"><div><h1>Exceptions</h1><p>Find an order and inspect the records behind its financial impact.</p></div></div>
    <FilterBar filters={filters} change={value => { change(value); resetPage(); }} />
    <form className="filters" onSubmit={event => { event.preventDefault(); setTerm(search.trim()); resetPage(); }}>
      <label><span>Order reference</span><input type="search" value={search} onChange={event => { const value=event.target.value; setSearch(value); if (!value) { setTerm(""); resetPage(); } }} maxLength={128} placeholder="Search orders" /></label>
      <button className="control" type="submit">Search</button>
      <label><span>Sort by impact</span><select aria-label="Sort by impact" value={sort} onChange={event => { setSort(event.target.value); resetPage(); }}><option value="impact_desc">Highest first</option><option value="impact_asc">Lowest first</option></select></label>
    </form>
    {data ? <section className="panel"><ExceptionTable items={data.items} /><div className="pagination"><button className="control" disabled={!cursors.length} onClick={() => setCursors(cursors.slice(0,-1))}>Previous</button><span>Page {cursors.length+1}</span><button className="control" disabled={!data.nextCursor} onClick={() => { if (data.nextCursor) setCursors([...cursors,data.nextCursor]); }}>Next</button></div></section> :
      <><Pending error={error} retry={reload} />{error && cursors.length > 0 && <button className="control" onClick={resetPage}>Return to first page</button>}</>}
  </>;
}
