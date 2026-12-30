"""Independent Decimal oracle for the versioned synthetic fixture baseline."""
import argparse
import json
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from datetime import datetime

root = Path(__file__).resolve().parents[1]
def load(name):
    return json.loads((root / "data/seeds/canonical" / name).read_text())
policy=load("policy.json")
orders={r["order_ref"]:r for r in load("erp-orders.json")}
tracking=defaultdict(list)
for row in load("tracking-webhooks.json"): tracking[row["order_ref"]].append(row)
billing=defaultdict(list)
for row in load("billing-invoices.json"): billing[row["order_ref"]].append(row)
as_of=datetime.fromisoformat("2026-12-30T00:00:00+00:00")
def time(stamp): return datetime.fromisoformat(stamp.replace("Z","+00:00"))
def rounded(value): return int(Decimal(value).quantize(Decimal("1"),rounding=ROUND_HALF_UP))
def usd(amount,currency): return rounded(Decimal(amount)*Decimal(policy["fx_rates"][currency])*100)
rows={}
def add(key,kind,carrier,tier,amount):
    assert key not in rows
    rows[key]=(kind,carrier,tier,amount)

for ref,order in orders.items():
    timeline=sorted(tracking[ref],key=lambda x:(time(x["event_at"]),x["event_ref"]))
    delivered=[time(x["event_at"]) for x in timeline if x["status"]=="Delivered"]
    if order["status"]!="CANCELLED":
        if (delivered and min(delivered)>time(order["promised_end"])) or (not delivered and as_of>time(order["promised_end"])):
            penalty=rounded(Decimal(usd(order["order_value"],order["currency"]))*policy["sla_bps"].get(order["tier"],0)/10000)
            add("SLA:"+ref,"SLA_BREACH",order["carrier"],order["tier"],penalty)
        if not delivered and timeline and (as_of-time(timeline[-1]["event_at"])).total_seconds()>policy["stalled_after_seconds"]:
            add("HANDLING:"+ref,"STALLED_SHIPMENT",order["carrier"],order["tier"],policy["stalled_handling_cents"])
    # Later non-delivered evidence, cancellation versus delivery, and the known preserved raw conflict F02.
    contradiction=(order["status"]=="CANCELLED" and bool(delivered)) or (
       bool(delivered) and any(time(t["event_at"])>min(delivered) and t["status"]!="Delivered" for t in timeline))
    if contradiction or ref=="SS-0001":
        add("CONFLICT:"+ref,"ORPHAN_CONFLICT",order["carrier"],order["tier"],0 if "HANDLING:"+ref in rows else policy["orphan_handling_cents"])

for ref,entries in billing.items():
    order=orders.get(ref)
    charges=sorted([r for r in entries if r["kind"]=="CHARGE"],key=lambda r:(r["billed_at"],r["invoice_ref"]))
    by_group=defaultdict(list)
    for charge in charges:by_group[(charge["carrier"],charge["charge_ref"])].append(charge)
    assignments=defaultdict(int)
    for credit in [r for r in entries if r["kind"]=="POSTED_CREDIT"]:
        group=by_group[(credit["carrier"],credit["charge_ref"])]
        target=next((q for q in group if q["invoice_ref"]==credit.get("applies_to_invoice_ref")),None) if credit.get("applies_to_invoice_ref") else (group[0] if group else None)
        if target:assignments[target["invoice_ref"]]+=usd(credit["amount"],credit["currency"])
    for pos,charge in enumerate(charges):
        net=max(0,usd(charge["amount"],charge["currency"])-assignments[charge["invoice_ref"]])
        carrier=charge["carrier"]
        if not order:
            add("BILL:"+charge["invoice_ref"],"ORPHAN_CONFLICT",carrier,"UNKNOWN",net);continue
        if order["status"]=="CANCELLED" or order.get("duplicate_of_order_ref") or pos>0 or charge.get("duplicate_of_invoice_ref") or carrier!=order["carrier"]:
            add("BILL:"+charge["invoice_ref"],"BILLING_OVERCHARGE",carrier,order["tier"],net);continue
        if order.get("contracted_rate"):
            contract=usd(order["contracted_rate"],order["contracted_currency"])
        else:
            match=next(x for x in policy["carrier_contracts"] if x["carrier"]==carrier and x["tier"]==order["tier"])
            contract=usd(match["expected_rate"],match["currency"])
        tolerance=max(policy["billing_tolerance_floor_cents"],rounded(Decimal(contract)*policy["billing_tolerance_bps"]/10000))
        if net-contract>tolerance:add("BILL:"+charge["invoice_ref"],"BILLING_OVERCHARGE",carrier,order["tier"],net-contract)
for ref,events in tracking.items():
    if ref not in orders:
        attached=any(key.startswith("BILL:") and kind=="ORPHAN_CONFLICT" and value>0
                     for key,(kind,_,_,value) in rows.items() if any(key=="BILL:"+x["invoice_ref"] for x in billing[ref]))
        carriers={r["carrier"] for r in events}
        add("CONFLICT:"+ref,"ORPHAN_CONFLICT",next(iter(carriers)) if len(carriers)==1 else "UNKNOWN","UNKNOWN",0 if attached else policy["orphan_handling_cents"])

def main():
    p=argparse.ArgumentParser()
    p.add_argument("evidence",type=Path)
    args=p.parse_args()
    observed=json.loads(args.evidence.read_text())
    # Compare each economic item independently of SQL rankings and aggregates.
    actual={r["impact_key"]:(r["type"],int(r["cents"])) for r in observed["findings"]}
    expected={key:(kind,amount) for key,(kind,carrier,tier,amount) in rows.items()}
    assert expected==actual,{"missing":{k:expected[k] for k in expected.keys()-actual.keys()},
        "extra":{k:actual[k] for k in actual.keys()-expected.keys()},"mismatch":{k:(expected[k],actual[k]) for k in expected.keys()&actual.keys() if expected[k]!=actual[k]}}
    total=sum(v[3] for v in rows.values())
    assert total==int(observed["overview"]["totalAtRiskCents"])
    for index,field in [(0,"byType"),(1,"byCarrier"),(2,"byTier")]:
        parts=defaultdict(int)
        for entry in rows.values():parts[entry[index]]+=entry[3]
        assert dict(parts)=={r["key"]:int(r["cents"]) for r in observed["overview"][field]}
    print(json.dumps({"independent_items":len(expected),"exact_total_cents":str(total),"partitions":"matched","oracle":"Python Decimal ROUND_HALF_UP"}))
if __name__=="__main__": main()
