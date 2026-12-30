"use client";

import { useId, useState, useSyncExternalStore } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { Overview } from "@/lib/contracts/reconciliation";
import { label, money } from "./shared";

const classificationColors: Record<Overview["byClass"][number]["key"], string> = {
  CONTRACTUAL_PENALTY: "var(--orbit-violet)",
  DISPUTABLE_CHARGE: "var(--orbit-mint)",
  MODELED_OPERATING_COST: "var(--orbit-deep)",
};
const monthDay = Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const dayLabel = (day: string) => monthDay.format(new Date(day + "T00:00:00Z"));

function subscribe(listener: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function OverviewCharts({ daily, classes }: {
  daily: NonNullable<Overview["daily"]>;
  classes: Overview["byClass"];
}) {
  const animate = !useSyncExternalStore(subscribe, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => true);
  const [range, setRange] = useState("all");
  const gradient = useId();
  const clipped = range === "all" ? daily : daily.slice(-Number(range));
  const series = clipped.map(row => ({ ...row, dollars: Number(row.linkedCents) / 100, rate: row.ratePercent === null ? null : Number(row.ratePercent) }));
  const recent = series.slice(-10);
  const donut = classes.filter(item => item.cents !== "0").map(item => ({
    ...item, name: label(item.key), share: Number(item.cents), fill: classificationColors[item.key],
  }));

  return <>
    <section className="efferd-chart panel efferd-area" aria-label="Exposure by promised date">
      <div className="efferd-chart-header"><div><h2>Exposure by promised date</h2><p>Daily linked exposure in USD. Findings without an order are excluded.</p></div>
        <select aria-label="Chart range" value={range} onChange={event => setRange(event.target.value)}>
          <option value="all">Analysis window</option><option value="14">Last 14 days</option><option value="7">Last 7 days</option>
        </select>
      </div>
      <div className="efferd-plot">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart accessibilityLayer data={series} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
            <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--orbit-violet)" stopOpacity={0.45}/><stop offset="55%" stopColor="var(--orbit-violet)" stopOpacity={0.12}/><stop offset="100%" stopColor="var(--orbit-violet)" stopOpacity={0}/></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={8} minTickGap={22} tickFormatter={dayLabel} />
            <YAxis axisLine={false} tickLine={false} tickMargin={8} width={52} tickFormatter={value => "$" + Number(value).toLocaleString("en-US")} />
            <Tooltip cursor={false} labelFormatter={value => typeof value === "string" ? dayLabel(value) : ""} formatter={(_, __, item) => [money(item.payload.linkedCents), "Linked exposure"]} />
            <Area type="monotoneX" dataKey="dollars" dot={false} stroke="var(--orbit-violet)" strokeWidth={2} fill={"url(#" + gradient + ")"} isAnimationActive={animate}/>
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
    <section className="efferd-chart panel efferd-donut" aria-label="Exposure by classification">
      <h2>Exposure by classification</h2><p>Share of selected financial exposure.</p>
      {donut.length > 0 ? <>
        <div className="efferd-plot">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <PieChart accessibilityLayer>
              <Pie data={donut} dataKey="share" nameKey="name" innerRadius="44%" outerRadius="89%" stroke="var(--card)" strokeWidth={4} cornerRadius={8} isAnimationActive={animate} labelLine={false} label={({ cx, cy, midAngle, innerRadius, outerRadius, percent, index }) => {
                if (typeof percent !== "number" || percent < .05 || midAngle == null || index == null) return null;
                const angle = -midAngle * Math.PI / 180;
                const radius = (Number(innerRadius) + Number(outerRadius)) / 2;
                return <text x={Number(cx) + radius * Math.cos(angle)} y={Number(cy) + radius * Math.sin(angle)} textAnchor="middle" dominantBaseline="central" fill={donut[index]?.key === "MODELED_OPERATING_COST" ? "var(--foreground)" : "var(--background)"}>{Math.round(percent * 100)}%</text>;
              }} />
              <Tooltip formatter={(_, __, item) => [money(item.payload.cents), item.payload.name]} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="efferd-legend">{donut.map(row => <li key={row.key}><span aria-hidden style={{ background: row.fill }} />{row.name}<strong>{money(row.cents)}</strong></li>)}</ul>
      </> : <p>No exposure in this selection.</p>}
    </section>
    <section className="efferd-chart panel efferd-half" aria-label="SLA outcomes">
      <h2>SLA outcomes</h2><p>Eligible and breached orders by promised date.</p>
      <div className="efferd-plot"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart accessibilityLayer data={recent} margin={{ right: 8, top: 12 }}>
          <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={8} tickFormatter={dayLabel} minTickGap={12} />
          <YAxis axisLine={false} tickLine={false} width={28} allowDecimals={false} />
          <Tooltip labelFormatter={value => typeof value === "string" ? dayLabel(value) : ""} />
          <Bar dataKey="met" name="Met SLA" stackId="sla" fill="var(--orbit-mint)" barSize={6} isAnimationActive={animate} />
          <Bar dataKey="breached" name="Breached" stackId="sla" fill="var(--orbit-violet)" radius={[4,4,0,0]} barSize={6} isAnimationActive={animate} />
        </BarChart>
      </ResponsiveContainer></div>
    </section>
    <section className="efferd-chart panel efferd-half" aria-label="SLA breach rate by date">
      <h2>SLA breach rate by date</h2><p>Share of eligible orders that breached SLA.</p>
      <div className="efferd-plot"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart accessibilityLayer data={recent} margin={{ right: 8, top: 12 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={8} tickFormatter={dayLabel} minTickGap={12} />
          <YAxis domain={[0,100]} axisLine={false} tickLine={false} width={38} tickFormatter={value => value + "%"} />
          <Tooltip labelFormatter={value => typeof value === "string" ? dayLabel(value) : ""} formatter={(_, __, item) => [item.payload.ratePercent + "%", "Breach rate"]}/>
          <Line type="monotoneX" dataKey="rate" dot={{ r: 3, fill: "var(--orbit-lilac)" }} stroke="var(--orbit-violet)" strokeWidth={2} isAnimationActive={animate} />
        </LineChart>
      </ResponsiveContainer></div>
    </section>
  </>;
}
