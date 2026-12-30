import { beforeAll,afterAll,it,expect } from "vitest";
import pg from "pg";
import {randomUUID} from "node:crypto";
import {writeFile} from "node:fs/promises";
import {digest,newToken,inSession} from "@/lib/db/scoped";
import {ingest} from "@/lib/ingestion/service";
import {verifiedBaseline} from "@/lib/ingestion/fixtures";
import {financialOverview,listExceptions,exceptionDetail} from "@/lib/services/finance";
import type {Feed} from "@/lib/ingestion/parse";

let owner:pg.Pool,runtime:pg.Pool;
beforeAll(async()=>{
 const a=process.env.TEST_DATABASE_URL,b=process.env.INGESTION_TEST_DATABASE_URL;
 if(!a||!b||!new URL(a).pathname.endsWith("_test")||new URL(a).pathname!==new URL(b).pathname||
  new URL(a).host!==new URL(b).host||new URL(a).username===new URL(b).username) throw new Error("Set distinct test owner and runtime URLs");
 owner=new pg.Pool({connectionString:a});runtime=new pg.Pool({connectionString:b});
});
afterAll(async()=>{await Promise.all([owner?.end(),runtime?.end()]);});
async function scope(){
 const id=randomUUID(),token=newToken();
 await owner.query(`INSERT INTO swiftship.demo_sessions(id,token_digest,expires_at,analysis_window_start,as_of,seed_version,policy_version,bootstrap_state)
 VALUES($1,$2,clock_timestamp()+interval '24 hours','2026-11-30T00:00:00Z','2026-12-30T00:00:00Z','swiftship-seed-v1','swiftship-demo-v1','READY')`,[id,digest(Buffer.from(token,"base64url"))]);
 return {id,token};
}
const cents=(parts:{cents:string}[])=>parts.reduce((s,p)=>s+BigInt(p.cents),0n).toString();
it("reconciles actual messy baseline, verifies independent boundaries, partition equality and stable replay",async()=>{
 const s=await scope(),feeds=await verifiedBaseline();
 for(const feed of feeds) await ingest(runtime,s.token,"phase03-first-"+feed.source,[feed]);
 const overview=await financialOverview(runtime,s.token,{});
 console.log(JSON.stringify({overview}));
 expect(overview.quarantineOpen).toBe(11);
 for(const parts of [overview.byType,overview.byCarrier,overview.byClass,overview.byTier!,overview.byFixGroup!])expect(cents(parts)).toBe(overview.totalAtRiskCents);
 const daily = overview.daily ?? [];
 expect(daily).toHaveLength(31);
 expect(daily.reduce((total,row)=>total+row.breached,0)).toBe(overview.sla.breached);
 expect(daily.reduce((total,row)=>total+row.met+row.breached,0)).toBe(overview.sla.eligible);
 const {rows:[linked]} = await owner.query(`
   SELECT coalesce(sum(i.usd_cents),0)::text AS cents FROM swiftship.financial_impacts i
   JOIN swiftship.exceptions e ON (e.session_id,e.id)=(i.session_id,i.exception_id)
   WHERE i.session_id=$1 AND i.active AND e.active AND e.order_id IS NOT NULL`, [s.id]);
 expect(daily.reduce((total,row)=>total+BigInt(row.linkedCents),0n).toString()).toBe(linked.cents);
 expect(overview.sla.eligible).toBe(126);
 expect(overview.sla).toEqual({eligible:126,breached:30,ratePercent:"23.81"});
 expect(overview.slaByTier).toEqual([{tier:"ENTERPRISE",eligible:43,breached:11,ratePercent:"25.58"},{tier:"STANDARD",eligible:83,breached:19,ratePercent:"22.89"}]);
 expect(overview.topFixes).toHaveLength(3);expect(overview.topExceptions).toHaveLength(3);
 const {rows:findings}=await owner.query(`
 SELECT e.order_ref,e.type,e.subtype,e.discriminator,i.usd_cents::text AS cents,i.impact_key,e.id,
 i.class,i.fix_group FROM swiftship.exceptions e JOIN swiftship.financial_impacts i ON
 (e.session_id,e.id)=(i.session_id,i.exception_id) WHERE e.session_id=$1 AND e.active AND i.active ORDER BY e.type,e.order_ref,e.subtype,e.discriminator`,[s.id]);
 const has=(order:string,type:string)=>findings.filter(r=>r.order_ref===order&&r.type===type);
 expect(has("SS-0001","SLA_BREACH")).toHaveLength(0);
 expect(has("SS-0002","SLA_BREACH")[0].cents).toBe("392501");
 expect(has("SS-0003","SLA_BREACH")[0].cents).toBe("108410");
 expect(has("SS-0004","SLA_BREACH")).toHaveLength(1);
 expect(has("SS-0005","STALLED_SHIPMENT")).toHaveLength(0);
 expect(has("SS-0006","STALLED_SHIPMENT")[0].cents).toBe("2500");
 expect(has("SS-0007","STALLED_SHIPMENT")).toHaveLength(0);
 expect(has("SS-0010","BILLING_OVERCHARGE")).toHaveLength(0);
 expect(has("SS-0011","BILLING_OVERCHARGE")[0].cents).toBe("1001");
 expect(has("SS-0008","BILLING_OVERCHARGE")[0].cents).toBe("65000");
 expect(has("SS-0014","BILLING_OVERCHARGE")[0].cents).toBe("18000");
 expect(has("SS-0015","BILLING_OVERCHARGE").find(r=>r.discriminator==="INV-0015-SECOND").cents).toBe("63000");
 expect(has("SS-ORPHAN-SHARED","BILLING_OVERCHARGE")).toHaveLength(0);
 expect(has("SS-ORPHAN-SHARED","ORPHAN_CONFLICT").map(r=>r.cents).sort()).toEqual(["0","50000"]);
 expect(has("SS-ORPHAN-TRACK","ORPHAN_CONFLICT")[0].cents).toBe("1500");
 expect(has("SS-ORPHAN-BILL","ORPHAN_CONFLICT")[0].cents).toBe("84000");
 expect(has("SS-0012","ORPHAN_CONFLICT")).toHaveLength(1);
 expect(has("SS-0013","ORPHAN_CONFLICT")).toHaveLength(1);
 expect(has("SS-0001","ORPHAN_CONFLICT")).toHaveLength(1);
 expect(has("SS-0006","SLA_BREACH")).toHaveLength(1);
 expect(has("SS-0006","BILLING_OVERCHARGE")).toHaveLength(1);
 const {rows:[provenance]}=await owner.query(`SELECT count(*)::int missing FROM swiftship.financial_impacts i WHERE i.session_id=$1 AND i.active AND NOT EXISTS
 (SELECT FROM swiftship.impact_evidence ev WHERE ev.session_id=i.session_id AND ev.impact_key=i.impact_key)`,[s.id]);
 expect(provenance.missing).toBe(0);
 const details=await Promise.all(overview.topExceptions.map(e=>exceptionDetail(runtime,s.token,e.id)));
 expect(details.every(d=>d.impacts.length>0)).toBe(true);
 const filtered=await financialOverview(runtime,s.token,{type:"BILLING_OVERCHARGE"});
 expect(filtered.sla).toEqual(overview.sla);expect(filtered.quarantineOpen).toBe(11);
 expect(filtered.totalAtRiskCents).toBe(overview.overchargeCents);
 const absent=await financialOverview(runtime,s.token,{carrier:"ZZZ"});
 expect(absent.sla).toEqual({eligible:0,breached:0,ratePercent:null});
 expect(absent.totalAtRiskCents).toBe("0");
 const page=await listExceptions(runtime,s.token,{limit:5});
 expect(page.items).toHaveLength(5);expect(page.nextCursor).toBeTruthy();
 const next=await listExceptions(runtime,s.token,{limit:5,cursor:page.nextCursor!});
 expect(next.items.some(x=>page.items.some(y=>x.id===y.id))).toBe(false);
 await inSession(runtime,s.token,true,async(client)=>{await client.query("SELECT swiftship.reconcile_current_session()");});
 expect(await financialOverview(runtime,s.token,{})).toEqual(overview);
 for(const feed of feeds)await ingest(runtime,s.token,"phase03-replay-"+feed.source,[feed]);
 expect(await financialOverview(runtime,s.token,{})).toEqual(overview);
 const other=await scope();
 expect((await financialOverview(runtime,other.token,{})).totalAtRiskCents).toBe("0");
 await expect(exceptionDetail(runtime,other.token,overview.topExceptions[0]!.id)).rejects.toMatchObject({status:404});
 const {rows:rounding}=await inSession(runtime,s.token,false,c=>c.query(`
 SELECT swiftship.usd_cents(1234.50,1.1)::text eur,swiftship.usd_cents(1.005,1)::text half,
 swiftship.usd_cents(99999999999999.123456,1)::text large
 `));
 expect(rounding[0]).toEqual({eur:"135795",half:"101",large:"9999999999999912"});
 const target=process.env.SWIFTSHIP_PHASE03_EVIDENCE_FILE;
 if(target)await writeFile(target,JSON.stringify({session:s.id,overview,findings,details,filtered,absent,rounding,provenance,replayInvariant:true},null,2)+"\n");
});

it("rolls back ingestion if reconciliation storage fails",async()=>{
 const s=await scope();
 await owner.query(`CREATE FUNCTION swiftship.phase03_test_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF NEW.order_ref='P03-ROLLBACK' THEN RAISE EXCEPTION 'controlled reconciliation failure'; END IF; RETURN NEW; END $$;
 CREATE TRIGGER phase03_test_failure BEFORE INSERT ON swiftship.exceptions FOR EACH ROW EXECUTE FUNCTION swiftship.phase03_test_failure()`);
 try{
  const feed:Feed={source:"erp",format:"json",trustedFixture:true,content:JSON.stringify([{
   order_ref:"P03-ROLLBACK",customer_ref:"DEMO",tier:"ENTERPRISE",carrier:"ALDER_LINE",promised_end:"2026-12-15",order_value:"2000",currency:"USD",status:"OPEN",available_at:"2026-12-14"
  }])};
  await expect(ingest(runtime,s.token,"phase03-rollback-test",[feed])).rejects.toMatchObject({code:"P0001"});
  const {rows:[r]}=await owner.query(`SELECT (SELECT count(*)::int FROM swiftship.orders WHERE session_id=$1) orders,
   (SELECT count(*)::int FROM swiftship.raw_records WHERE session_id=$1) raw,
   (SELECT count(*)::int FROM swiftship.ingestion_batches WHERE session_id=$1) batches,
   (SELECT count(*)::int FROM swiftship.exceptions WHERE session_id=$1) exceptions`,[s.id]);
  expect(r).toEqual({orders:0,raw:0,batches:0,exceptions:0});
 }finally{await owner.query("DROP TRIGGER phase03_test_failure ON swiftship.exceptions; DROP FUNCTION swiftship.phase03_test_failure()");}
});
