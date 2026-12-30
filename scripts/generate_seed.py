"""Generate the versioned SwiftShip synthetic fixtures using only Python's standard library."""

import argparse
import csv
import hashlib
import io
import json
import random
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VERSION = "swiftship-seed-v1"
GENERATOR_VERSION = "1.0.0"
RNG_SEED = 20261230
AS_OF = datetime(2026, 12, 30, tzinfo=UTC)
START = AS_OF - timedelta(days=30)
CARRIERS = ("ALDER_LINE", "BRIDGEWAY_FREIGHT", "ORCHARD_TRANSIT", "RIVERMARK_PARCEL")
CURRENCIES = ("USD", "EUR", "GBP")
TIERS = ("ENTERPRISE", "STANDARD")
SOURCE = {
    "erp": ("order_ref", "data/seeds/raw/erp-orders.csv"),
    "tracking": ("event_ref", "data/seeds/raw/tracking-webhooks.json"),
    "billing": ("invoice_ref", "data/seeds/raw/billing-invoices.csv"),
}
CANONICAL_NAMES = {"erp": "erp-orders", "tracking": "tracking-webhooks", "billing": "billing-invoices"}


def stamp(value):
    return value.isoformat(timespec="seconds").replace("+00:00", "Z")


def clock(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def amount(cents):
    return f"{Decimal(cents) / 100:.2f}"


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n").encode()


def csv_bytes(rows):
    output = io.StringIO(newline="")
    columns = list(dict.fromkeys(field for row in rows for field in row))
    writer = csv.DictWriter(output, fieldnames=columns, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue().encode()


def make_orders(randomizer):
    orders = []
    for number in range(1, 129):
        carrier = CARRIERS[(number - 1) % len(CARRIERS)]
        tier = "ENTERPRISE" if number % 3 == 2 else "STANDARD"
        promised = AS_OF - timedelta(days=2 + number * 11 % 26, hours=3)
        if number == 16:
            promised = datetime(2026, 12, 24, tzinfo=UTC)
        currency = "USD" if number <= 15 else CURRENCIES[number % len(CURRENCIES)]
        rate = 100_000 if number in (10, 11, 14) else randomizer.randint(18_000, 110_000)
        value = randomizer.randint(75_000, 1_200_000)
        high_value = {2: 7_850_024, 3: 5_420_507, 6: 8_710_034, 13: 6_990_115}
        status = "CANCELLED" if number in (8, 12) else (
            "OPEN" if number in (4, 5, 6) or number > 20 and number % 13 == 0 else "FULFILLED"
        )
        orders.append({
            "order_ref": f"SS-{number:04d}",
            "customer_ref": f"DEMO-CUST-{1 + number % 31:03d}",
            "tier": "ENTERPRISE" if number == 6 else tier,
            "carrier": carrier,
            "promised_start": stamp(promised - timedelta(hours=12)),
            "promised_end": stamp(promised),
            "order_value": amount(high_value.get(number, value)),
            "currency": currency,
            "contracted_rate": None if number == 19 else amount(rate),
            "contracted_currency": None if number == 19 else currency,
            "status": status,
            "cancelled_at": stamp(promised - timedelta(hours=3)) if status == "CANCELLED" else None,
            "duplicate_of_order_ref": "SS-0007" if number == 9 else None,
            "available_at": stamp(promised - timedelta(hours=39)),
        })
    return orders


def timeline(number, order):
    promised = clock(order["promised_end"])
    if number == 1:
        last = promised
    elif number == 2:
        last = promised + timedelta(seconds=1)
    elif number in (3, 13) or number > 20 and number % 7 == 0:
        last = promised + timedelta(hours=11)
    elif number in (4, 5, 6, 7):
        offsets = {4: timedelta(hours=8), 5: timedelta(hours=48),
                   6: timedelta(hours=48, seconds=1), 7: timedelta(hours=2)}
        last = AS_OF - offsets[number]
    else:
        last = promised - timedelta(hours=2)
    if number == 7:
        times = [last - timedelta(hours=77 - index * 5) for index in range(4)] + [last]
    elif number in (4, 5, 6):
        times = [promised - timedelta(hours=30 - index * 6) for index in range(4)] + [last]
    else:
        times = [last - timedelta(hours=28 - index * 7) for index in range(5)]
    statuses = ["PickedUp", "InTransit", "InTransit", "OutForDelivery", "Delivered"]
    if number in (4, 5, 6, 8) or order["status"] == "OPEN":
        statuses[3:] = ["Delayed", "InTransit"]
    if number == 13:
        statuses[3:] = ["Delivered", "InTransit"]
        times[3] = promised + timedelta(hours=1)
    return [
        {
            "event_ref": f"TRK-{number:04d}-{position:02d}",
            "order_ref": order["order_ref"],
            "carrier": order["carrier"],
            "status": status,
            "event_at": stamp(event),
            "available_at": stamp(min(event + timedelta(minutes=12), AS_OF)),
        }
        for position, (event, status) in enumerate(zip(times, statuses, strict=True), 1)
    ]


def invoice(invoice_ref, order_ref, carrier, billed, charge_ref, kind, value, currency, target=None, duplicate_of=None):
    return {
        "invoice_ref": invoice_ref, "order_ref": order_ref, "carrier": carrier,
        "billed_at": stamp(billed), "charge_ref": charge_ref, "kind": kind, "amount": amount(value),
        "currency": currency, "applies_to_invoice_ref": target, "duplicate_of_invoice_ref": duplicate_of,
        "available_at": stamp(min(billed + timedelta(minutes=30), AS_OF)),
    }


def make_billing(orders, randomizer):
    charges = []
    overrides = {6: 175_300, 8: 75_000, 10: 101_000, 11: 101_001, 14: 128_000, 16: 123_450, 17: 123_450}
    for number, order in enumerate(orders, 1):
        original = order["contracted_rate"]
        rate = int(Decimal(original) * 100) if original else 44_000
        difference = randomizer.randint(2_001, 39_900) if number % 6 == 0 else randomizer.randint(-600, 1300)
        currency = {16: "EUR", 17: "USD"}.get(number, order["currency"])
        charges.append(invoice(
            f"INV-{number:04d}", order["order_ref"], order["carrier"],
            min(clock(order["promised_end"]) + timedelta(hours=10), AS_OF - timedelta(hours=4)),
            f"SHIP-{number:04d}", "CHARGE", overrides.get(number, rate + difference), currency,
        ))
    billing = list(charges)
    for kind, numbers in (
        ("POSTED_CREDIT", [8, 14, *range(24, 38)]),
        ("REFUND_CLAIM", [14, *range(45, 54)]),
    ):
        for number in numbers:
            charge = charges[number - 1]
            value = 10_000 if number == 8 else 9_000 if number == 14 and kind == "REFUND_CLAIM" else (
                10_000 if number == 14 else randomizer.randint(2_000, 12_000)
            )
            prefix = "CRD" if kind == "POSTED_CREDIT" else "CLM"
            billing.append(invoice(
                f"{prefix}-{number:04d}", charge["order_ref"], charge["carrier"],
                clock(charge["billed_at"]) + timedelta(hours=1), charge["charge_ref"], kind,
                value, charge["currency"], charge["invoice_ref"],
            ))
    charge = charges[14]
    billing.append(invoice(
        "INV-0015-SECOND", charge["order_ref"], charge["carrier"],
        clock(charge["billed_at"]) + timedelta(minutes=15), charge["charge_ref"], "CHARGE",
        63_000, charge["currency"], duplicate_of=charge["invoice_ref"],
    ))
    for tag, order_ref, value in (("SHARED", "SS-ORPHAN-SHARED", 50_000), ("BILL", "SS-ORPHAN-BILL", 84_000)):
        billing.append(invoice(
            f"INV-ORPHAN-{tag}", order_ref, CARRIERS[0], AS_OF - timedelta(days=2),
            f"SHIP-ORPHAN-{tag}", "CHARGE", value, "USD",
        ))
    return billing


def canonical_data():
    randomizer = random.Random(RNG_SEED)
    orders = make_orders(randomizer)
    tracking = [event for number, order in enumerate(orders, 1) for event in timeline(number, order)]
    for tag in ("TRACK", "SHARED"):
        tracking.append({
            "event_ref": f"TRK-ORPHAN-{tag}", "order_ref": f"SS-ORPHAN-{tag}", "carrier": CARRIERS[0],
            "status": "InTransit", "event_at": stamp(AS_OF - timedelta(days=2)),
            "available_at": stamp(AS_OF - timedelta(days=2) + timedelta(minutes=12)),
        })
    return {"erp": orders, "tracking": tracking, "billing": make_billing(orders, randomizer)}


def make_policy():
    return {
        "policy_version": "swiftship-demo-v1", "policy_origin": "SYNTHETIC_DEMO",
        "effective_from": stamp(START), "effective_to": stamp(AS_OF + timedelta(seconds=1)),
        "billing_tolerance_floor_cents": 200, "billing_tolerance_bps": 100,
        "stalled_after_seconds": 172800, "stalled_handling_cents": 2500, "orphan_handling_cents": 1500,
        "sla_bps": {"ENTERPRISE": 500, "STANDARD": 200},
        "fx_rates": {"USD": "1.00000000", "EUR": "1.10000000", "GBP": "1.25000000"},
        "carrier_contracts": [
            {"carrier": carrier, "tier": tier, "currency": "USD",
             "expected_rate": amount(28_000 + 4_300 * index + (9_000 if tier == "ENTERPRISE" else 0))}
            for index, carrier in enumerate(CARRIERS) for tier in TIERS
        ],
    }


def messy_data(canonical):
    raw = {source: [dict(row) for row in rows] for source, rows in canonical.items()}
    raw["erp"][15]["promised_end"] = "24/12/2026"
    raw["erp"][16]["promised_end"] = clock(raw["erp"][16]["promised_end"]).astimezone(
        datetime.fromisoformat("2026-12-01T00:00:00+05:30").tzinfo
    ).isoformat(timespec="seconds")
    raw["billing"][15]["amount"] = "EUR 1.234,50"
    raw["billing"][16]["amount"] = "USD 1,234.50"
    raw["tracking"][31], raw["tracking"][34] = raw["tracking"][34], raw["tracking"][31]
    duplicates = {"erp": raw["erp"][17].copy(), "tracking": raw["tracking"][0].copy(),
                  "billing": raw["billing"][13].copy()}
    malformed = {
        "erp": [
            dict(raw["erp"][0], order_ref="SS-BAD-CARRIER", carrier=""),
            dict(raw["erp"][0], order_ref="SS-BAD-DATE", promised_end="31/02/2026"),
            dict(raw["erp"][0], order_ref="SS-BAD-AMBIGUOUS", promised_end="03/12/2026"),
        ],
        "tracking": [
            dict(raw["tracking"][0], event_ref="TRK-BAD-DATE", event_at="2026-12-37T08:00:00Z"),
            dict(raw["tracking"][0], event_ref="TRK-BAD-STATUS", status="LOST_PROBABLY"),
            {field: value for field, value in dict(raw["tracking"][0], event_ref="TRK-BAD-ORDER").items()
             if field != "order_ref"},
        ],
        "billing": [
            dict(raw["billing"][0], invoice_ref="INV-BAD-AMOUNT", amount="USD 1,2x0.50"),
            dict(raw["billing"][0], invoice_ref="INV-BAD-CURRENCY", currency="ZZZ"),
            dict(raw["billing"][0], invoice_ref="INV-BAD-SCALE", amount="120.0000001"),
            dict(raw["billing"][0], invoice_ref="INV-BAD-LOCALE", amount="1,234"),
        ],
    }
    conflicts = {source: [] for source in SOURCE}
    conflicts["tracking"].append(dict(raw["tracking"][1], status="Delayed"))
    for source, rows in raw.items():
        rows.extend([duplicates[source], *conflicts[source], *malformed[source]])
    return raw, malformed, conflicts


def fault_files(raw, canonical):
    def sample(source, ref, *fields, occurrence=0):
        key, path = SOURCE[source]
        matches = [(ordinal, row) for ordinal, row in enumerate(raw[source], 1) if row[key] == ref]
        ordinal, row = matches[occurrence]
        return {"file": path, "ordinal": ordinal, "source_ref": ref,
                "input": {field: row[field] for field in fields if field in row},
                "absent_fields": [field for field in fields if field not in row]}

    def case(case_id, expected, *records):
        return {"id": case_id, "expected": expected, "records": list(records)}

    def simulation_ref(file, index, *fields):
        row = simulations[file][index]
        return {"file": file, "ordinal": index + 1, "source_ref": row["order_ref"],
                "input": {field: row[field] for field in fields if field in row},
                "absent_fields": [field for field in fields if field not in row]}

    copy = dict(canonical["erp"][15], order_ref="SIM-ERP-ALIAS-001")
    renamed = copy.pop("promised_end")
    alias_path = "data/fixtures/erp-renamed-column.json"
    conflict_path = "data/fixtures/erp-invalid-alias.json"
    simulations = {
        alias_path: [dict(copy, promisedWindowEnd=renamed)],
        conflict_path: [
            dict(copy, order_ref="SIM-ERP-ALIAS-CONFLICT", promisedWindowEnd=renamed,
                 promised_end="2026-12-25T00:00:00Z"),
            dict(copy, order_ref="SIM-ERP-UNSUPPORTED", deliveryDeadline=renamed),
        ],
    }
    event = lambda ref: sample("tracking", ref, "status", "event_at", "order_ref")
    erp = lambda ref: sample("erp", ref, "promised_end", "tier", "status", "carrier")
    bill = lambda ref: sample("billing", ref, "amount", "currency", "kind", "charge_ref",
                              "applies_to_invoice_ref", "duplicate_of_invoice_ref")
    cases = [
        case("F01", "Keep one normalized event and retain both raw occurrences.",
             sample("tracking", "TRK-0001-01", "status", "event_at"),
             sample("tracking", "TRK-0001-01", "status", "event_at", occurrence=1),
             sample("erp", "SS-0018", "promised_end", occurrence=1)),
        case("F02", "Retain the changed event in conflict quarantine without overwriting the first.",
             event("TRK-0001-02"), sample("tracking", "TRK-0001-02", "status", "event_at", occurrence=1)),
        case("F03", "Order the timeline by event_at then event_ref, regardless of raw ordinal.",
             event("TRK-0007-05"), event("TRK-0007-02")),
        case("F04", "Normalize unambiguous day-first dates, ISO offsets and explicit decimal locales.",
             erp("SS-0016"), erp("SS-0017"), bill("INV-0016"), bill("INV-0017")),
        case("F05", "Keep accepted unmatched records for orphan reconciliation.",
             event("TRK-ORPHAN-SHARED"), event("TRK-ORPHAN-TRACK"),
             sample("billing", "INV-ORPHAN-SHARED", "order_ref", "amount"),
             sample("billing", "INV-ORPHAN-BILL", "order_ref", "amount")),
        case("F06", "Quarantine the missing carrier on its exact field path.", erp("SS-BAD-CARRIER")),
        case("F07", "Quarantine invalid date, amount, scale, required key and enum values with exact reasons.",
             erp("SS-BAD-DATE"), bill("INV-BAD-AMOUNT"), bill("INV-BAD-SCALE"),
             event("TRK-BAD-DATE"), event("TRK-BAD-STATUS"), event("TRK-BAD-ORDER")),
        case("F08", "On-deadline delivery is on time. One second after is late. Check both tiers and overdue undelivered.",
             erp("SS-0001"), event("TRK-0001-05"), erp("SS-0002"), event("TRK-0002-05"),
             erp("SS-0003"), event("TRK-0003-05"), erp("SS-0004"), event("TRK-0004-05")),
        case("F09", "USD 1,010.00 equals tolerance and USD 1,010.01 exceeds it. Include cancelled and duplicate billing.",
             sample("erp", "SS-0010", "contracted_rate", "contracted_currency"),
             bill("INV-0010"), bill("INV-0011"), erp("SS-0008"), bill("INV-0008"),
             sample("erp", "SS-0009", "duplicate_of_order_ref"), bill("INV-0009"), bill("INV-0015-SECOND")),
        case("F10", "Exactly 48h is not stalled. 48h plus 1 second qualifies. Delivered after a gap is not stalled.",
             event("TRK-0005-05"), event("TRK-0006-05"), event("TRK-0007-04"), event("TRK-0007-05")),
        case("F11", "Keep cancelled-but-delivered and delivered-then-transit facts without inferring a physical cause.",
             erp("SS-0012"), event("TRK-0012-05"), event("TRK-0013-04"), event("TRK-0013-05")),
        case("F12", "Only a posted credit reduces its target. Treat a claim, exact replay and secondary charge separately.",
             bill("INV-0014"), bill("CRD-0014"), bill("CLM-0014"),
             sample("billing", "INV-0014", "amount", "kind", occurrence=1),
             bill("INV-0015"), bill("INV-0015-SECOND")),
        case("F13", "Submit each same fixture file twice through Phase 02. Normalized counts remain invariant.",
             *({"file": path, "operation": "repeat unchanged file"} for _, path in SOURCE.values())),
        case("F14", "Map the recognized alias and record the mapping.",
             simulation_ref(alias_path, 0, "promisedWindowEnd", "promised_end")),
        case("F15", "Quarantine a disagreeing alias and a missing canonical field with an unsupported rename.",
             simulation_ref(conflict_path, 0, "promisedWindowEnd", "promised_end"),
             simulation_ref(conflict_path, 1, "deliveryDeadline", "promised_end")),
        case("F16", "Quarantine unknown currency, ambiguous separators and an ambiguous date.",
             bill("INV-BAD-CURRENCY"), bill("INV-BAD-LOCALE"), erp("SS-BAD-AMBIGUOUS")),
    ]
    cases.append(case("OVERLAP", "Keep one overdue/stall/overcharge case with all three sources. SQL owns attribution.",
                      erp("SS-0006"), event("TRK-0006-05"), bill("INV-0006")))
    return {path: json_bytes(rows) for path, rows in simulations.items()} | {
        "data/fixtures/fault-cases.json": json_bytes(cases),
    }


def render():
    canonical = canonical_data()
    raw, malformed, conflicts = messy_data(canonical)
    files = fault_files(raw, canonical)
    files["data/seeds/canonical/policy.json"] = json_bytes(make_policy())
    order_refs = {row["order_ref"] for row in canonical["erp"]}
    sources = {}
    for source, rows in raw.items():
        identity, path = SOURCE[source]
        canonical_path = f"data/seeds/canonical/{CANONICAL_NAMES[source]}.json"
        files[path] = csv_bytes(rows) if path.endswith(".csv") else json_bytes(rows)
        files[canonical_path] = json_bytes(canonical[source])
        readable = canonical[source]
        invalid = malformed[source]
        conflicted = conflicts[source]
        sources[source] = {
            "path": path, "canonical_path": canonical_path, "identity": identity,
            "raw_records": len(rows), "expected_unique_readable": len({row[identity] for row in readable}),
            "intentional_exact_duplicates": len(rows) - len(readable) - len(invalid) - len(conflicted),
            "intentional_conflicting_duplicates": len(conflicted),
            "intentional_malformed": len(invalid),
            "malformed_refs": [row[identity] for row in invalid],
            "orphan_order_refs": sorted({row["order_ref"] for row in readable} - order_refs),
            "carrier_distribution": {carrier: sum(row["carrier"] == carrier for row in readable) for carrier in CARRIERS},
        }
    manifest = {
        "dataset": "synthetic", "seed_version": VERSION, "generator_version": GENERATOR_VERSION,
        "generation_seed": RNG_SEED, "policy_version": "swiftship-demo-v1", "currency": "USD",
        "period_start": stamp(START), "analysis_timestamp": stamp(AS_OF),
        "sources": sources, "erp_tier_distribution": {
            tier: sum(row["tier"] == tier for row in canonical["erp"]) for tier in TIERS
        },
        "fault_cases": [f"F{number:02d}" for number in range(1, 17)] + ["OVERLAP"],
        "file_sha256": {path: hashlib.sha256(data).hexdigest() for path, data in sorted(files.items())},
        "count_semantics": "Raw counts and expected readable identities describe fixtures. Phase 02 measures actual accepted counts.",
    }
    return files | {"data/seeds/manifest.json": json_bytes(manifest)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-root", type=Path, default=ROOT)
    parser.add_argument("--check", action="store_true", help="Compare all generated bytes with existing files")
    arguments = parser.parse_args()
    files = render()
    for name, data in files.items():
        target = arguments.output_root / name
        if arguments.check:
            if not target.is_file() or target.read_bytes() != data:
                parser.exit(1, f"Fixture differs from generator: {name}\n")
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
    print(f"{'Verified' if arguments.check else 'Generated'} {len(files)} files for {VERSION} at {stamp(AS_OF)}")


if __name__ == "__main__":
    main()
