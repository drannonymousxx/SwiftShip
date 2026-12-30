import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import { exceptionListQuerySchema, pageSchema, type Filters } from "@/lib/contracts/base";
import { exceptionDetailSchema, exceptionSummarySchema, overviewSchema } from "@/lib/contracts/reconciliation";
import { inSession, isoSql } from "@/lib/db/scoped";
import { ServiceProblem } from "@/lib/ingestion/problem";
import { createHmac, timingSafeEqual } from "node:crypto";

const summary = `
 SELECT e.*,coalesce(i.cents,0)::text AS cents,coalesce(i.classes,'{}') AS classes,
 coalesce((SELECT jsonb_agg(jsonb_build_object('rawId',r.id,'source',r.source,'sourceRef',r.source_ref) ORDER BY r.source,r.source_ref,r.id)
 FROM swiftship.exception_evidence ev JOIN swiftship.raw_records r ON (r.session_id,r.id)=(ev.session_id,ev.raw_id)
 WHERE ev.session_id=e.session_id AND ev.exception_id=e.id),'[]'::jsonb) AS refs
 FROM swiftship.exceptions e LEFT JOIN LATERAL (
 SELECT sum(usd_cents)::numeric AS cents,array_agg(DISTINCT class ORDER BY class) AS classes
 FROM swiftship.financial_impacts i WHERE i.session_id=e.session_id AND i.exception_id=e.id AND i.active
 ) i ON true WHERE e.session_id=$1
`;
const summaryJson = `jsonb_build_object('id',id,'type',type,'subtype',subtype,'orderRef',order_ref,'orderId',order_id,
 'carrier',carrier,'tier',tier,'impactCents',cents,'status',status,'active',active,'impactClasses',classes,
 'evidenceRefs',refs,'detectedAt',${isoSql("detected_at")})`;
const conditions = `($2::text IS NULL OR carrier::text=$2) AND ($3::text IS NULL OR tier::text=$3)
 AND ($4::text IS NULL OR type::text=$4)`;
const args = (id:string, filters:Filters) => [id,filters.carrier??null,filters.tier??null,filters.type??null];

export function financialOverview(pool:Pool,token:string|undefined,filters:Filters) {
 return inSession(pool,token,false,async(client,session)=>{
  await client.query("SET LOCAL jit=off");
  const {rows:[row]}=await client.query(`
   WITH summaries AS MATERIALIZED (${summary}), selected AS MATERIALIZED (SELECT * FROM summaries WHERE active AND ${conditions}),
   ledger AS MATERIALIZED (SELECT i.*,s.carrier,s.tier,s.type,s.order_id FROM swiftship.financial_impacts i JOIN selected s
     ON (i.session_id,i.exception_id)=(s.session_id,s.id) WHERE i.active),
   eligible_orders AS MATERIALIZED (
    SELECT o.order_ref,o.carrier,o.tier,o.promised_end,c.as_of
    FROM swiftship.orders o JOIN swiftship.raw_records r ON (r.session_id,r.id)=(o.session_id,o.raw_id)
    JOIN swiftship.finance_clock c ON c.session_id=o.session_id
    WHERE o.session_id=$1 AND o.status<>'CANCELLED' AND o.promised_end BETWEEN c.analysis_window_start AND c.as_of
      AND r.available_at<=c.as_of AND ($2::text IS NULL OR o.carrier::text=$2) AND ($3::text IS NULL OR o.tier::text=$3)
   ), delivery AS MATERIALIZED (
    SELECT order_ref,min(event_at) AS delivered_at FROM swiftship.finance_tracking
    WHERE session_id=$1 AND status='Delivered' GROUP BY order_ref
   ), eligible AS MATERIALIZED (
    SELECT o.*,l.delivered_at FROM eligible_orders o LEFT JOIN delivery l USING(order_ref)
   ),
   sla AS (
    SELECT count(*)::int eligible,count(*) FILTER(WHERE
      o.delivered_at>o.promised_end OR (o.delivered_at IS NULL AND o.as_of>o.promised_end))::int breached
     FROM eligible o
   ),
   tiers AS (
    SELECT o.tier,count(*)::int eligible,count(*) FILTER(WHERE o.delivered_at>o.promised_end OR
      (o.delivered_at IS NULL AND o.as_of>o.promised_end))::int breached
     FROM eligible o GROUP BY o.tier
   ),
   dated_exposure AS (
    SELECT (o.promised_end AT TIME ZONE 'UTC')::date AS report_date,sum(l.usd_cents) cents
    FROM ledger l JOIN swiftship.orders o ON (o.session_id,o.id)=(l.session_id,l.order_id)
    GROUP BY 1
   ),
   dated_sla AS (
    SELECT (promised_end AT TIME ZONE 'UTC')::date AS report_date,count(*)::int eligible,
      count(*) FILTER(WHERE delivered_at>promised_end OR (delivered_at IS NULL AND as_of>promised_end))::int breached
    FROM eligible GROUP BY 1
   ),
   chart_days AS (
    SELECT dates.at_midnight::date AS report_date FROM swiftship.finance_clock c CROSS JOIN LATERAL generate_series(
      (c.analysis_window_start AT TIME ZONE 'UTC')::date::timestamp,
      (c.as_of AT TIME ZONE 'UTC')::date::timestamp,interval '1 day') AS dates(at_midnight)
   ),
   fixes AS (
    SELECT fix_group AS key,sum(usd_cents) AS cents,count(DISTINCT exception_id)::int AS n,
      array_agg(DISTINCT exception_id ORDER BY exception_id) AS ids
    FROM ledger GROUP BY fix_group HAVING sum(usd_cents)>0 ORDER BY sum(usd_cents) DESC,fix_group::text LIMIT 3
   ),
   ranked AS (SELECT * FROM selected ORDER BY cents::numeric DESC,id LIMIT 3)
   SELECT jsonb_build_object(
    'asOf',${isoSql("c.as_of")},'windowStart',${isoSql("c.analysis_window_start")},'policyVersion',c.policy_version,
    'currency','USD','filters',$5::jsonb,
    'totalAtRiskCents',(SELECT coalesce(sum(usd_cents),0)::text FROM ledger),
    'overchargeCents',(SELECT coalesce(sum(usd_cents),0)::text FROM ledger WHERE type='BILLING_OVERCHARGE' AND class='DISPUTABLE_CHARGE'),
    'overchargeCount',(SELECT count(DISTINCT exception_id)::int FROM ledger WHERE type='BILLING_OVERCHARGE'),
    'quarantineOpen',(SELECT count(*)::int FROM swiftship.quarantine WHERE session_id=$1 AND status='OPEN'),
    'sla',jsonb_build_object('eligible',sla.eligible,'breached',sla.breached,
      'ratePercent',CASE WHEN sla.eligible>0 THEN round(sla.breached::numeric*100/sla.eligible,2)::text END),
    'slaByTier',coalesce((SELECT jsonb_agg(jsonb_build_object('tier',tier,'eligible',eligible,'breached',breached,
      'ratePercent',CASE WHEN eligible>0 THEN round(breached::numeric*100/eligible,2)::text END) ORDER BY tier) FROM tiers),'[]'),
    'daily',coalesce((SELECT jsonb_agg(jsonb_build_object('day',d.report_date::text,'linkedCents',coalesce(e.cents,0)::text,
      'met',coalesce(s.eligible-s.breached,0),'breached',coalesce(s.breached,0),
      'ratePercent',CASE WHEN s.eligible>0 THEN round(s.breached::numeric*100/s.eligible,2)::text END) ORDER BY d.report_date)
      FROM chart_days d LEFT JOIN dated_exposure e USING(report_date) LEFT JOIN dated_sla s USING(report_date)),'[]'::jsonb),
    'byType',coalesce((SELECT jsonb_agg(jsonb_build_object('key',key,'cents',amount::text) ORDER BY key)
      FROM (SELECT type AS key,sum(usd_cents) amount FROM ledger GROUP BY type) d),'[]'),
    'byCarrier',coalesce((SELECT jsonb_agg(jsonb_build_object('key',key,'cents',amount::text) ORDER BY key)
      FROM (SELECT carrier AS key,sum(usd_cents) amount FROM ledger GROUP BY carrier) d),'[]'),
    'byClass',coalesce((SELECT jsonb_agg(jsonb_build_object('key',key,'cents',amount::text) ORDER BY key)
      FROM (SELECT class AS key,sum(usd_cents) amount FROM ledger GROUP BY class) d),'[]'),
    'byTier',coalesce((SELECT jsonb_agg(jsonb_build_object('key',key,'cents',amount::text) ORDER BY key)
      FROM (SELECT tier AS key,sum(usd_cents) amount FROM ledger GROUP BY tier) d),'[]'),
    'byFixGroup',coalesce((SELECT jsonb_agg(jsonb_build_object('key',key,'cents',amount::text) ORDER BY key)
      FROM (SELECT fix_group AS key,sum(usd_cents) amount FROM ledger GROUP BY fix_group) d),'[]'),
    'topFixes',coalesce((SELECT jsonb_agg(jsonb_build_object('key',key,'cents',cents::text,'contributorCount',n,'exceptionIds',ids)
      ORDER BY cents DESC,key::text) FROM fixes),'[]'),
    'topExceptions',coalesce((SELECT jsonb_agg(${summaryJson} ORDER BY cents::numeric DESC,id) FROM ranked),'[]')
   ) AS data FROM swiftship.finance_clock c CROSS JOIN sla
  `,[...args(session.id,filters),JSON.stringify(filters)]);
  return overviewSchema.parse(row.data);
 });
}

type ListQuery=z.infer<typeof exceptionListQuerySchema>;
const cursor=z.object({revision:z.string(),filters:z.string(),cents:z.string().regex(/^\d+$/),id:z.uuid()});
function signature(text:string,token:string){return createHmac("sha256",token).update("finance-list:"+text).digest("base64url");}
export function listExceptions(pool:Pool,token:string|undefined,query:ListQuery){
 return inSession(pool,token,false,async(client,session)=>{
  const {limit,cursor:raw,q,sort="impact_desc",...filters}=query;
  const order=sort==="impact_asc" ? {compare:">",direction:"ASC"} : {compare:"<",direction:"DESC"};
  const scope=JSON.stringify([filters.carrier??null,filters.tier??null,filters.type??null,q??null,...(sort==="impact_asc" ? [sort] : [])]);
  let position:z.infer<typeof cursor>|null=null;
  if(raw){
   try{
    const payload=raw.slice(0,-43),sig=raw.slice(-43),expected=signature(payload,token!);
    if(sig.length!==43||!timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))throw new Error("cursor");
    position=cursor.parse(JSON.parse(Buffer.from(payload,"base64url").toString("utf8")));
    if(position.filters!==scope)throw new Error("scope");
   }catch{throw new ServiceProblem(400,"INVALID_INPUT","Invalid financial cursor.");}
   if(position.revision!==session.revision)throw new ServiceProblem(409,"CONFLICT","The data changed. Restart at the first page.");
  }
  const {rows}=await client.query(`
    WITH summaries AS (${summary}) SELECT ${summaryJson} AS data FROM summaries WHERE active AND ${conditions}
    AND ($5::text IS NULL OR strpos(lower(order_ref),lower($5))>0)
    AND ($6::numeric IS NULL OR cents::numeric${order.compare}$6 OR (cents::numeric=$6 AND id>$7::uuid))
    ORDER BY cents::numeric ${order.direction},id LIMIT $8
  `,[...args(session.id,filters),q??null,position?.cents??null,position?.id??null,limit+1]);
  const items=rows.slice(0,limit).map(r=>exceptionSummarySchema.parse(r.data)),last=items.at(-1);
  const payload=last&&rows.length>limit?Buffer.from(JSON.stringify({revision:session.revision,filters:scope,cents:last.impactCents,id:last.id})).toString("base64url"):null;
  return pageSchema(exceptionSummarySchema).parse({items,nextCursor:payload?payload+signature(payload,token!):null});
 });
}

const baseEvidence=(alias:string,at:string,status:string)=>`'rawId',r.id,'source',r.source,'sourceRef',r.source_ref,
 'occurredAt',${isoSql(at)},'receivedAt',${isoSql("r.received_at")},'status',${status},'rawText',r.raw_text`;
export async function readExceptionDetail(client:PoolClient,session:string,id:string){
 await client.query("SET LOCAL jit=off");
  const {rows:[row]}=await client.query(`
 WITH summaries AS (${summary}), selected AS (SELECT * FROM summaries WHERE id=$2)
 SELECT jsonb_build_object(
 'exception',${summaryJson},
 'erp',(SELECT jsonb_build_object(${baseEvidence("o","o.promised_end","o.status")},
 'customerRef',o.customer_ref,'promisedStart',${isoSql("o.promised_start")},'promisedEnd',${isoSql("o.promised_end")},
 'carrier',o.carrier,'tier',o.tier,'orderValue',jsonb_build_object('currency',o.currency,'amount',o.order_value::text),
 'contractedRate',CASE WHEN o.contracted_rate IS NOT NULL THEN jsonb_build_object('currency',o.contracted_currency,'amount',o.contracted_rate::text) END)
 FROM swiftship.finance_orders o JOIN swiftship.raw_records r ON (r.session_id,r.id)=(o.session_id,o.raw_id) WHERE o.order_ref=selected.order_ref),
 'tracking',coalesce((SELECT jsonb_agg(jsonb_build_object(${baseEvidence("t","t.event_at","t.status")},'carrier',t.carrier)
 ORDER BY t.event_at,t.event_ref) FROM swiftship.finance_tracking t JOIN swiftship.raw_records r ON (r.session_id,r.id)=(t.session_id,t.raw_id)
 WHERE t.order_ref=selected.order_ref),'[]'),
 'billing',coalesce((SELECT jsonb_agg(jsonb_build_object(${baseEvidence("b","b.billed_at","b.kind")},'carrier',b.carrier,'chargeRef',b.charge_ref,
 'kind',b.kind,'original',jsonb_build_object('currency',b.currency,'amount',b.amount::text),'usdCents',b.cents::text)
 ORDER BY b.billed_at,b.invoice_ref) FROM swiftship.finance_invoices b JOIN swiftship.raw_records r ON (r.session_id,r.id)=(b.session_id,b.raw_id)
 WHERE b.order_ref=selected.order_ref),'[]'),
 'contractedCents',(SELECT contracted_cents::text FROM swiftship.finance_orders WHERE order_ref=selected.order_ref),
 'invoicedCents',(SELECT sum(cents)::text FROM swiftship.finance_invoices WHERE order_ref=selected.order_ref AND kind='CHARGE'),
 'impacts',coalesce((SELECT jsonb_agg(jsonb_build_object('key',i.impact_key,'impactClass',i.class,'cents',i.usd_cents::text,
 'policyVersion',i.policy_version,'formulaKey',i.formula_key,'fixGroup',i.fix_group,'explanation',i.explanation,
 'evidenceRefs',coalesce((SELECT jsonb_agg(jsonb_build_object('rawId',r.id,'source',r.source,'sourceRef',r.source_ref) ORDER BY r.id)
 FROM swiftship.impact_evidence ev JOIN swiftship.raw_records r ON (r.session_id,r.id)=(ev.session_id,ev.raw_id)
 WHERE ev.session_id=i.session_id AND ev.impact_key=i.impact_key),'[]')) ORDER BY i.impact_key)
 FROM swiftship.financial_impacts i WHERE i.session_id=selected.session_id AND i.exception_id=selected.id AND i.active),'[]'),
 'attributedImpactOwnerId',CASE WHEN cents='0' AND type='ORPHAN_CONFLICT' THEN
 (SELECT e.id FROM swiftship.exceptions e JOIN swiftship.financial_impacts i ON (i.session_id,i.exception_id)=(e.session_id,e.id)
 WHERE e.session_id=selected.session_id AND e.order_ref=selected.order_ref AND i.active AND i.usd_cents>0
 AND (i.impact_key LIKE 'HANDLING:%' OR e.subtype='ORPHAN_BILLING') ORDER BY i.impact_key LIMIT 1) END,
 'explanation',coalesce((SELECT string_agg(i.explanation,' ' ORDER BY i.impact_key) FROM swiftship.financial_impacts i
 WHERE i.session_id=selected.session_id AND i.exception_id=selected.id AND i.active),'Historical finding; current condition is inactive.'),
 'nextAction',CASE type WHEN 'SLA_BREACH' THEN 'Review delivery evidence and validate the SLA terms.'
 WHEN 'BILLING_OVERCHARGE' THEN 'Compare the original invoice and contract; prepare a carrier dispute.'
 WHEN 'STALLED_SHIPMENT' THEN 'Request a current tracking update from the carrier.'
 ELSE 'Investigate unmatched or conflicting source records.' END
 ) AS data FROM selected
 `,[session,id]);
 if(!row)throw new ServiceProblem(404,"NOT_FOUND","The requested exception was not found.");
 return exceptionDetailSchema.parse(row.data);
}
export function exceptionDetail(pool:Pool,token:string|undefined,id:string){
 return inSession(pool,token,false,(client,session)=>readExceptionDetail(client,session.id,id));
}
