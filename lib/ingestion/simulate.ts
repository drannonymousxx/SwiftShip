import type { Pool, PoolClient } from "pg";
import { simulationSchema } from "@/lib/contracts/operations";
import { digest, inSession, type Session } from "@/lib/db/scoped";
import { verifiedBaseline } from "./fixtures";
import { priorMutation, recordMutation, reserveMutation } from "./mutations";
import { parseFeed, type Feed } from "./parse";
import { ServiceProblem } from "./problem";
import { writeBatch } from "./service";

async function dirtyFeeds(session: Session, key: string): Promise<Feed[]> {
  const source = (await verifiedBaseline()).find(feed => feed.source === "tracking")!;
  const duplicate = parseFeed(source).rows.find(row => row.fields.event_ref === "TRK-0002-01")?.fields;
  if (!duplicate) throw new Error("The verified simulation reference is unavailable");
  const prefix = "SIM-" + digest(session.id + ":" + key).toString("hex").slice(0, 20);
  const order = prefix + "-ORDER";
  const date = session.asOf;
  return [
    { source: "erp", format: "json", trustedFixture: true, content: JSON.stringify([{
      order_ref: order, customer_ref: prefix + "-CUSTOMER", tier: "STANDARD", carrier: "ALDER_LINE",
      promisedWindowEnd: date, order_value: "400.00", currency: "USD", status: "FULFILLED", available_at: date,
    }]) },
    { source: "tracking", format: "json", trustedFixture: true, content: JSON.stringify([
      duplicate,
      { ...duplicate, status: duplicate.status === "Delayed" ? "InTransit" : "Delayed" },
      { event_ref: prefix + "-MALFORMED", order_ref: order, status: "PickedUp", event_at: date, available_at: date },
      { event_ref: prefix + "-ORPHAN", order_ref: prefix + "-UNKNOWN", carrier: "ALDER_LINE",
        status: "InTransit", event_at: date, available_at: date },
      { event_ref: prefix + "-DELIVERED", order_ref: order, carrier: "ALDER_LINE",
        status: "Delivered", event_at: date, available_at: date },
    ]) },
  ];
}

export function simulateDirtyFeed(pool: Pool, token: string | undefined, key: string) {
  return inSession(pool, token, true, async (client, session) => {
    const fingerprint = digest("dirty-feed-v1");
    const prior = await priorMutation(client, session.id, "simulate", key, fingerprint);
    if (prior) return { result: simulationSchema.parse(prior.result), replayed: true };

    const { rows: [previous] } = await client.query<{ count: number }>(
      "SELECT count(*)::int FROM swiftship.mutation_requests WHERE session_id=$1 AND operation='simulate'", [session.id],
    );
    if (previous!.count >= 5) throw new ServiceProblem(429, "RATE_LIMITED", "This session has run five dirty-feed simulations.");
    await reserveMutation(client, session.id);
    const { rows: history } = await client.query<{ id: string }>(
      "SELECT id FROM swiftship.exceptions WHERE session_id=$1 AND active", [session.id],
    );
    const before = await exposure(client, session.id);
    const { batch } = await writeBatch(client, session, await dirtyFeeds(session, key), { operation: "simulate", key, fingerprint });
    const { rows: createdExceptions } = await client.query(`
      SELECT e.id,e.order_ref AS "orderRef",e.type,coalesce(sum(i.usd_cents),0)::text AS cents
      FROM swiftship.exceptions e LEFT JOIN swiftship.financial_impacts i ON (i.session_id,i.exception_id)=(e.session_id,e.id) AND i.active
      WHERE e.session_id=$1 AND e.active AND e.id<>ALL($2::uuid[])
      GROUP BY e.id,e.type,e.order_ref ORDER BY sum(i.usd_cents) DESC NULLS LAST,e.order_ref,e.type,e.id
    `, [session.id, history.map(row => row.id)]);
    const after = await exposure(client, session.id);
    const { rows: [change] } = await client.query<{ cents: string }>("SELECT ($2::numeric-$1::numeric)::text AS cents", [before, after]);
    const result = simulationSchema.parse({ batch, createdExceptions, beforeCents: before, afterCents: after, deltaCents: change!.cents });
    await recordMutation(client, session.id, "simulate", key, fingerprint, batch.batchId, "COMMITTED", result);
    return { result, replayed: false };
  });
}

async function exposure(client: PoolClient, session: string) {
  const { rows: [row] } = await client.query<{ cents: string }>(`
    SELECT coalesce(sum(i.usd_cents),0)::text AS cents FROM swiftship.financial_impacts i
    JOIN swiftship.exceptions e ON (e.session_id,e.id)=(i.session_id,i.exception_id)
    WHERE i.session_id=$1 AND i.active AND e.active
  `, [session]);
  return row!.cents;
}
