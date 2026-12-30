import type { Pool } from "pg";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { inSession } from "@/lib/db/scoped";
import { readExceptionDetail } from "@/lib/services/finance";
import { communicationsSchema, type Communications, type ExceptionDetail } from "@/lib/contracts/reconciliation";
import { exposureSchema, utcSchema } from "@/lib/contracts/base";
import { ServiceProblem } from "@/lib/ingestion/problem";

const contextSchema = z.strictObject({
  asOf: utcSchema, policyVersion: z.string(), penaltyBps: z.number().int().nullable(),
  stalledAfterSeconds: z.number().int(), elapsedSeconds: z.string().nullable(),
  toleranceCents: exposureSchema.nullable(), orderExposureCents: exposureSchema,
  related: z.array(z.object({ id: z.uuid(), type: z.string(), impactCents: exposureSchema })),
});
type Context = z.infer<typeof contextSchema>;
type Bill = ExceptionDetail["billing"][number];

// Format integer cents without converting to a floating-point value.
function usd(cents: string | null) {
  if (cents === null) return "unavailable";
  const negative = cents.startsWith("-");
  const digits = cents.replace(/^-/, "").padStart(3, "0");
  return (negative ? "-" : "") + "USD " + digits.slice(0, -2) + "." + digits.slice(-2);
}
function literal(value: string | null) {
  return value === null ? "unavailable" : JSON.stringify(value);
}
function original(bill: Bill) {
  const value = bill.original.currency + " " + bill.original.amount;
  const normalized = usd(bill.usdCents);
  return value === normalized ? value : value + " (" + normalized + ")";
}
function invoiceText(bill: Bill) {
  return literal(bill.sourceRef) + " dated " + bill.occurredAt + ": " + original(bill);
}

export function renderCommunications(detail: ExceptionDetail, context: Context): Communications {
  const e = detail.exception;
  const order = literal(e.orderRef);
  const latest = detail.tracking.at(-1);
  const delivered = detail.tracking.find(event => event.status === "Delivered");
  const promised = detail.erp?.promisedEnd ?? null;
  const charge = detail.billing.find(b => b.kind === "CHARGE" && detail.impacts.some(i => i.key === "BILL:" + b.sourceRef));
  const credits = detail.billing.filter(b => b.kind === "POSTED_CREDIT");
  const claims = detail.billing.filter(b => b.kind === "REFUND_CLAIM");
  const allocated = credits.filter(b => detail.impacts.some(i => i.evidenceRefs.some(r => r.rawId === b.rawId)));
  const bills = detail.billing.filter(b => b.kind === "CHARGE");
  const refs = [...new Map([...e.evidenceRefs, ...detail.impacts.flatMap(i => i.evidenceRefs),
    ...(detail.erp ? [detail.erp] : []), ...detail.tracking, ...detail.billing]
    .map(r => [r.rawId, { rawId: r.rawId, source: r.source, sourceRef: r.sourceRef }])).values()];
  const missing = [!detail.erp && "ERP order", !latest && "tracking evidence", !bills.length && "invoice evidence",
    detail.contractedCents === null && "contracted amount"].filter((v): v is string => Boolean(v));
  let observation: string;
  let concern: string;
  let team: string;
  switch (e.type) {
    case "SLA_BREACH":
      observation = delivered
        ? "Delivery was recorded at " + delivered.occurredAt + " (event " + literal(delivered.sourceRef) + "), after the promised deadline " + (promised ?? "unavailable") + "."
        : "No delivery is recorded by the analysis cutoff " + context.asOf + "; the promised deadline was " + (promised ?? "unavailable") + ".";
      concern = "The shipment missed its delivery commitment; review the carrier timeline and service terms.";
      team = "Operations and Finance";
      break;
    case "BILLING_OVERCHARGE":
      observation = (charge ? "Affected invoice " + invoiceText(charge) + ". " : "Affected invoice evidence unavailable. ") + detail.explanation;
      concern = "Review whether the charge is supported by the shipment and synthetic contract evidence.";
      team = "Finance";
      break;
    case "STALLED_SHIPMENT":
      observation = latest
        ? "Latest tracking event " + literal(latest.sourceRef) + " was " + latest.status + " at " + latest.occurredAt + "; " + (context.elapsedSeconds ?? "unknown") + " seconds elapsed by " + context.asOf + ", exceeding the configured " + context.stalledAfterSeconds + "-second threshold."
        : "No usable tracking evidence is available.";
      concern = "The shipment may need a carrier status check.";
      team = "Operations";
      break;
    case "ORPHAN_CONFLICT":
      observation = (!detail.erp ? "No matching ERP order is available. " : "") + detail.explanation;
      concern = "Reconcile the source records before relying on the reported shipment status or charge.";
      team = "Data Operations and Finance";
      break;
  }
  if (latest && delivered && latest.occurredAt > delivered.occurredAt && latest.status !== "Delivered") {
    observation += " A later tracking update " + literal(latest.sourceRef) + " reports " + latest.status + " at " + latest.occurredAt + "; this conflicts with the delivery event and requires verification.";
  }
  observation = "Order " + order + " (" + e.carrier + ", " + e.tier + "). " + observation;
  if (!e.active) observation = "Historical inactive exception. " + detail.explanation;
  const classification = detail.impacts.map(i => {
    const label = { CONTRACTUAL_PENALTY: "synthetic modeled contractual penalty", DISPUTABLE_CHARGE: "potentially disputable charge", MODELED_OPERATING_COST: "synthetic modeled operating reserve" }[i.impactClass];
    const policy = i.formulaKey === "SLA_TIER_BPS" && context.penaltyBps !== null
      ? " The policy applies " + context.penaltyBps + " basis points (" + (context.penaltyBps / 100) + "%) of the USD-normalized order value once when delivery is late or overdue; it is independent of delay duration."
      : i.formulaKey === "RATE_EXCESS" ? " The full net excess is attributed when it exceeds tolerance " + usd(context.toleranceCents) + "." : "";
    return label + " " + usd(i.cents) + " under rule " + i.formulaKey + " (" + i.policyVersion + "). " + i.explanation + policy;
  }).join(" ");
  const comparison = "Contracted amount " + usd(detail.contractedCents) + (detail.erp?.contractedRate ? " (ERP original " + detail.erp.contractedRate.currency + " " + detail.erp.contractedRate.amount + ")" : "") + "; gross invoiced charges " + usd(detail.invoicedCents) + ". "
    + (bills.length ? "Invoices: " + bills.map(invoiceText).join("; ") + ". " : "No invoice evidence. ")
    + (credits.length ? "Posted credits: " + credits.map(invoiceText).join("; ") + ". " : "No posted credit recorded. ")
    + (claims.length ? "Refund claims (not posted credits): " + claims.map(invoiceText).join("; ") + "." : "No refund claim recorded.");
  const diagnosis = {
    exceptionId: e.id, orderId: e.orderId, orderRef: e.orderRef, type: e.type, subtype: e.subtype, carrier: e.carrier, tier: e.tier,
    impactCents: e.impactCents, impactClasses: e.impactClasses, orderExposureCents: context.orderExposureCents,
    asOf: context.asOf, promisedAt: promised, deliveredAt: delivered?.occurredAt ?? null,
    latestTrackingAt: latest?.occurredAt ?? null, contractedCents: detail.contractedCents, invoicedCents: detail.invoicedCents,
    policyVersion: context.policyVersion, impacts: detail.impacts, attributedImpactOwnerId: detail.attributedImpactOwnerId, observation, concern, unknownCause: "The physical cause cannot be established from these source records.",
    calculation: classification || "No active financial impact is attributed.",
    comparison, nextAction: detail.nextAction, team, missingEvidence: missing,
    evidenceRefs: refs, relatedExceptions: context.related, sourceEvidence: {
      erp: detail.erp ? { sourceRef: detail.erp.sourceRef, rawId: detail.erp.rawId, orderValue: detail.erp.orderValue, contractedRate: detail.erp.contractedRate } : null,
      tracking: detail.tracking.map(t => ({ rawId: t.rawId, sourceRef: t.sourceRef, occurredAt: t.occurredAt, status: t.status })),
      billing: detail.billing.map(b => ({ rawId: b.rawId, sourceRef: b.sourceRef, occurredAt: b.occurredAt, kind: b.kind, original: b.original, usdCents: b.usdCents })),
    },
  };
  const templates: Communications["templates"] = [];
  if (e.active && e.type === "BILLING_OVERCHARGE" && charge && detail.erp && e.impactClasses.includes("DISPUTABLE_CHARGE") && e.impactCents !== "0") {
    templates.push({ kind: "CARRIER_DISPUTE", recipient: e.carrier + " billing team",
      subject: "Invoice review request — order " + order + ", invoice " + literal(charge.sourceRef),
      body: "Dear Billing Team,\n\nPlease review invoice " + invoiceText(charge) + " for order " + order + ". The recorded shipment contract is " + usd(detail.contractedCents) + ". "
        + (allocated.length ? "Allocated posted credits: " + allocated.map(invoiceText).join("; ") + ". " : "No posted credit is allocated to this invoice. ")
        + "The ledger identifies " + usd(e.impactCents) + " as potentially disputable. " + detail.explanation
        + " Please reconcile the charge against the shipment and contract, provide supporting documentation, and issue a correction or credit if warranted.\n\nRegards,\nSwiftShip Finance Operations",
      evidenceRefs: e.evidenceRefs });
  }
  if (e.active && detail.erp && latest && (e.type === "SLA_BREACH" || e.type === "STALLED_SHIPMENT")) {
    templates.push({ kind: "CUSTOMER_UPDATE", recipient: "Customer operations contact",
      subject: "Shipment update — order " + order,
      body: "Dear Customer,\n\nWe are writing about order " + order + ", promised by " + promised + ". "
        + (delivered ? "A delivery event was recorded at " + delivered.occurredAt + " (reference " + literal(delivered.sourceRef) + "). "
          : "As of " + context.asOf + ", delivery has not been recorded. The latest tracking update was " + latest.status + " at " + latest.occurredAt + " (reference " + literal(latest.sourceRef) + "). ")
        + (delivered && latest.occurredAt > delivered.occurredAt && latest.status !== "Delivered" ? "A later carrier status conflicts with that delivery record; we will verify it. " : "")
        + "We recognize the disruption this may cause. Our next step is to confirm the shipment status with the carrier and communicate verified information when available. We appreciate your patience.\n\nRegards,\nSwiftShip Customer Operations",
      evidenceRefs: refs.filter(r => r.source !== "billing") });
  }
  return communicationsSchema.parse({ exceptionId: e.id, diagnosis, templates, grounding: { status: "VERIFIED", evidenceCount: refs.length } });
}

export function verifyCommunications(candidate: unknown, detail: ExceptionDetail, context: Context): boolean {
  const parsed = communicationsSchema.safeParse(candidate);
  return parsed.success && isDeepStrictEqual(parsed.data, renderCommunications(detail, context));
}

export async function getCommunications(pool: Pool, token: string | undefined, id: string) {
  return inSession(pool, token, false, async (client, session) => {
    const detail = await readExceptionDetail(client, session.id, id);
    const { rows: [row] } = await client.query(`
      SELECT jsonb_build_object('asOf',to_char(c.as_of AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'policyVersion',c.policy_version,'penaltyBps',p.penalty_bps,'stalledAfterSeconds',c.stalled_after_seconds,
        'elapsedSeconds',(SELECT extract(epoch FROM c.as_of-max(t.event_at))::text
           FROM swiftship.finance_tracking t WHERE t.session_id=$1 AND t.order_ref=$2),
        'toleranceCents',CASE WHEN $4::numeric IS NOT NULL THEN greatest(c.billing_tolerance_floor_cents,round($4::numeric*c.billing_tolerance_bps/10000))::text END,
        'orderExposureCents',coalesce((SELECT sum(i.usd_cents)::text FROM swiftship.financial_impacts i JOIN swiftship.exceptions e
           ON (e.session_id,e.id)=(i.session_id,i.exception_id) WHERE e.session_id=$1 AND e.order_ref=$2 AND e.active AND i.active),'0'),
        'related',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'type',e.type,'impactCents',coalesce((SELECT sum(i.usd_cents)::text FROM swiftship.financial_impacts i
           WHERE (i.session_id,i.exception_id)=(e.session_id,e.id) AND i.active),'0')) ORDER BY e.type,e.id)
           FROM swiftship.exceptions e WHERE e.session_id=$1 AND e.order_ref=$2 AND e.active AND e.id<>$3),'[]')) AS data
      FROM swiftship.finance_clock c LEFT JOIN swiftship.sla_policies p ON p.policy_version=c.policy_version AND p.tier=$5
      WHERE c.session_id=$1
    `, [session.id, detail.exception.orderRef, id, detail.contractedCents, detail.exception.tier]);
    if (!row) throw new ServiceProblem(404, "NOT_FOUND", "Analysis context unavailable.");
    const context = contextSchema.parse(row.data);
    const result = renderCommunications(detail, context);
    if (!verifyCommunications(result, detail, context)) throw new ServiceProblem(500, "INTERNAL", "Communication grounding failed.");
    return result;
  });
}


export async function verifyAgainstDatabase(pool: Pool, token: string | undefined, id: string, candidate: unknown) {
  const actual = await getCommunications(pool, token, id);
  const parsed = communicationsSchema.safeParse(candidate);
  return parsed.success && isDeepStrictEqual(parsed.data, actual);
}
