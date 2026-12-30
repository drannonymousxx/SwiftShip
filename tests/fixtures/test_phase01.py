"""Independent checks over committed source files and generator reproducibility."""

import csv
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = "data/seeds/manifest.json"


def read_json(path):
    return json.loads((ROOT / path).read_bytes())


def read_source(path):
    if path.endswith(".csv"):
        with (ROOT / path).open(newline="", encoding="utf8") as source:
            return list(csv.DictReader(source))
    return read_json(path)


def instant(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


class Phase01Fixtures(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manifest = read_json(MANIFEST_PATH)
        cls.raw = {source: read_source(entry["path"]) for source, entry in cls.manifest["sources"].items()}
        cls.clean = {
            source: read_json(entry["canonical_path"]) for source, entry in cls.manifest["sources"].items()
        }
        cls.cases = {case["id"]: case for case in read_json("data/fixtures/fault-cases.json")}

    def lookup(self, source, ref):
        key = self.manifest["sources"][source]["identity"]
        return next(row for row in self.clean[source] if row[key] == ref)

    def test_files_match_manifest_and_clean_regeneration(self):
        with tempfile.TemporaryDirectory() as scratch:
            run = subprocess.run([sys.executable, str(ROOT / "scripts/generate_seed.py"), "--output-root", scratch],
                                 capture_output=True, text=True, check=True)
            self.assertIn("Generated 11 files", run.stdout)
            for path, digest in self.manifest["file_sha256"].items():
                with self.subTest(file=path):
                    data = (ROOT / path).read_bytes()
                    self.assertEqual(hashlib.sha256(data).hexdigest(), digest)
                    self.assertEqual(data, (Path(scratch) / path).read_bytes())
            self.assertEqual((ROOT / MANIFEST_PATH).read_bytes(), (Path(scratch) / MANIFEST_PATH).read_bytes())

    def test_unique_readable_counts_and_raw_occurrence_accounting(self):
        for source, minimum in {"erp": 120, "tracking": 600, "billing": 150}.items():
            entry, raw, clean = self.manifest["sources"][source], self.raw[source], self.clean[source]
            key = entry["identity"]
            groups = {}
            for row in raw:
                groups.setdefault(row[key], []).append(row)
            ids = {row[key] for row in clean}
            self.assertEqual(len(ids), len(clean))
            self.assertGreaterEqual(len(ids), minimum)
            self.assertEqual(len(ids), entry["expected_unique_readable"])
            self.assertEqual(len(raw), entry["raw_records"])
            self.assertEqual(set(groups) - ids, set(entry["malformed_refs"]))
            self.assertEqual(len(set(groups) - ids), entry["intentional_malformed"])
            duplicates = sum(sum(row == variants[0] for row in variants[1:]) for variants in groups.values())
            conflicts = sum(sum(row != variants[0] for row in variants[1:]) for variants in groups.values())
            self.assertEqual(duplicates, entry["intentional_exact_duplicates"])
            self.assertEqual(conflicts, entry["intentional_conflicting_duplicates"])
            self.assertEqual(len(raw), len(ids) + duplicates + conflicts + len(set(groups) - ids))

    def test_canonical_schema_precision_and_analysis_window(self):
        start = instant(self.manifest["period_start"])
        as_of = instant(self.manifest["analysis_timestamp"])
        self.assertEqual(as_of - start, timedelta(days=30))
        self.assertEqual(self.manifest["analysis_timestamp"], "2026-12-30T00:00:00Z")
        self.assertEqual(Counter(row["tier"] for row in self.clean["erp"]), self.manifest["erp_tier_distribution"])
        self.assertEqual(set(self.manifest["erp_tier_distribution"]), {"ENTERPRISE", "STANDARD"})
        self.assertEqual({row["currency"] for row in self.clean["billing"]}, {"USD", "EUR", "GBP"})

        required = {
            "erp": {"order_ref", "customer_ref", "tier", "carrier", "promised_end", "order_value", "currency", "status"},
            "tracking": {"event_ref", "order_ref", "carrier", "status", "event_at"},
            "billing": {"invoice_ref", "order_ref", "carrier", "billed_at", "charge_ref", "kind", "amount", "currency"},
        }
        for source, rows in self.clean.items():
            self.assertEqual(Counter(row["carrier"] for row in rows), self.manifest["sources"][source]["carrier_distribution"])
            for row in rows:
                self.assertTrue(required[source].issubset(row))
                self.assertTrue(all(row[field] not in ("", None) for field in required[source]))
                self.assertTrue(start <= instant(row["available_at"]) <= as_of, row)
                for field in ("event_at", "billed_at"):
                    if field in row:
                        self.assertTrue(start <= instant(row[field]) <= instant(row["available_at"]), row)
                for field in ("order_value", "amount", "contracted_rate"):
                    if row.get(field) is not None:
                        self.assertRegex(row[field], r"^[0-9]+\.[0-9]{2}$")
                        self.assertGreaterEqual(Decimal(row[field]), 0)

    def test_all_fault_records_match_actual_file_occurrences(self):
        self.assertEqual(set(self.cases), {f"F{number:02d}" for number in range(1, 17)} | {"OVERLAP"})
        files = {path: read_source(path) for path in {
            record["file"] for case in self.cases.values() for record in case["records"]
        }}
        for case in self.cases.values():
            for evidence in case["records"]:
                if "ordinal" not in evidence:
                    self.assertEqual(evidence["operation"], "repeat unchanged file")
                    continue
                row = files[evidence["file"]][evidence["ordinal"] - 1]
                for field, value in evidence["input"].items():
                    observed = row[field]
                    expected = "" if value is None and evidence["file"].endswith(".csv") else value
                    self.assertEqual(observed, expected, (case["id"], field))
                for field in evidence["absent_fields"]:
                    self.assertNotIn(field, row)

    def test_exact_webhook_duplicate_conflict_and_raw_arrival(self):
        same = [row for row in self.raw["tracking"] if row["event_ref"] == "TRK-0001-01"]
        changed = [row for row in self.raw["tracking"] if row["event_ref"] == "TRK-0001-02"]
        self.assertEqual(len(same), 2)
        self.assertEqual(same[0], same[1])
        self.assertEqual(len(changed), 2)
        self.assertNotEqual(changed[0]["status"], changed[1]["status"])
        first, second = self.cases["F03"]["records"]
        self.assertLess(first["ordinal"], second["ordinal"])
        self.assertGreater(instant(first["input"]["event_at"]), instant(second["input"]["event_at"]))

    def test_mixed_formats_and_orphans(self):
        date, offset, eur, usd = [row["input"] for row in self.cases["F04"]["records"]]
        self.assertEqual(datetime.strptime(date["promised_end"], "%d/%m/%Y").date(),
                         instant(self.lookup("erp", "SS-0016")["promised_end"]).date())
        self.assertEqual(instant(offset["promised_end"]), instant(self.lookup("erp", "SS-0017")["promised_end"]))
        self.assertEqual(Decimal(eur["amount"].removeprefix("EUR ").replace(".", "").replace(",", ".")),
                         Decimal(self.lookup("billing", "INV-0016")["amount"]))
        self.assertEqual(Decimal(usd["amount"].removeprefix("USD ").replace(",", "")),
                         Decimal(self.lookup("billing", "INV-0017")["amount"]))
        erp_ids = {order["order_ref"] for order in self.clean["erp"]}
        for source in ("tracking", "billing"):
            orphans = {row["order_ref"] for row in self.clean[source]} - erp_ids
            self.assertEqual(sorted(orphans), self.manifest["sources"][source]["orphan_order_refs"])
        shared = "SS-ORPHAN-SHARED"
        self.assertIn(shared, self.manifest["sources"]["tracking"]["orphan_order_refs"])
        self.assertIn(shared, self.manifest["sources"]["billing"]["orphan_order_refs"])

    def test_sla_stall_and_conflict_boundaries(self):
        as_of = instant(self.manifest["analysis_timestamp"])
        for number, tier, delay in ((1, "STANDARD", 0), (2, "ENTERPRISE", 1)):
            order = self.lookup("erp", f"SS-{number:04d}")
            event = self.lookup("tracking", f"TRK-{number:04d}-05")
            self.assertEqual(order["tier"], tier)
            self.assertEqual(event["status"], "Delivered")
            self.assertEqual(instant(event["event_at"]) - instant(order["promised_end"]), timedelta(seconds=delay))
        for number, elapsed in ((5, 172800), (6, 172801)):
            event = self.lookup("tracking", f"TRK-{number:04d}-05")
            self.assertEqual(event["status"], "InTransit")
            self.assertEqual(as_of - instant(event["event_at"]), timedelta(seconds=elapsed))
        prior = self.lookup("tracking", "TRK-0007-04")
        delivered = self.lookup("tracking", "TRK-0007-05")
        self.assertEqual(delivered["status"], "Delivered")
        self.assertGreater(instant(delivered["event_at"]) - instant(prior["event_at"]), timedelta(hours=48))
        self.assertEqual(self.lookup("erp", "SS-0012")["status"], "CANCELLED")
        self.assertEqual(self.lookup("tracking", "TRK-0012-05")["status"], "Delivered")
        self.assertEqual(self.lookup("tracking", "TRK-0013-04")["status"], "Delivered")
        self.assertEqual(self.lookup("tracking", "TRK-0013-05")["status"], "InTransit")

    def test_billing_boundaries_credits_and_matched_evidence(self):
        for number, difference in ((10, Decimal("10.00")), (11, Decimal("10.01"))):
            contract = self.lookup("erp", f"SS-{number:04d}")
            row = self.lookup("billing", f"INV-{number:04d}")
            self.assertEqual(row["currency"], contract["contracted_currency"])
            self.assertEqual(Decimal(row["amount"]) - Decimal(contract["contracted_rate"]), difference)
        credit = self.lookup("billing", "CRD-0014")
        claim = self.lookup("billing", "CLM-0014")
        self.assertEqual((credit["kind"], claim["kind"]), ("POSTED_CREDIT", "REFUND_CLAIM"))
        self.assertEqual(credit["applies_to_invoice_ref"], claim["applies_to_invoice_ref"])
        original = self.lookup("billing", "INV-0015")
        second = self.lookup("billing", "INV-0015-SECOND")
        self.assertEqual(original["charge_ref"], second["charge_ref"])
        self.assertEqual(second["duplicate_of_invoice_ref"], original["invoice_ref"])
        for number in (2, 3, 6, 13):
            order = self.lookup("erp", f"SS-{number:04d}")
            self.assertGreater(Decimal(order["order_value"]), 50_000)
            self.assertEqual(self.lookup("billing", f"INV-{number:04d}")["order_ref"], order["order_ref"])
            self.assertEqual(self.lookup("tracking", f"TRK-{number:04d}-05")["order_ref"], order["order_ref"])

    def test_aliases_are_isolated_from_baseline_and_exact_policy(self):
        valid, = read_json("data/fixtures/erp-renamed-column.json")
        conflicting, unsupported = read_json("data/fixtures/erp-invalid-alias.json")
        self.assertIn("promisedWindowEnd", valid)
        self.assertNotIn("promised_end", valid)
        self.assertNotEqual(conflicting["promised_end"], conflicting["promisedWindowEnd"])
        self.assertNotIn("promised_end", unsupported)
        self.assertTrue(all(not row["order_ref"].startswith("SIM-") for row in self.raw["erp"]))
        policy = read_json("data/seeds/canonical/policy.json")
        self.assertEqual(policy["policy_origin"], "SYNTHETIC_DEMO")
        self.assertEqual(policy["sla_bps"], {"ENTERPRISE": 500, "STANDARD": 200})
        self.assertEqual(policy["fx_rates"], {"USD": "1.00000000", "EUR": "1.10000000", "GBP": "1.25000000"})
        self.assertEqual(policy["billing_tolerance_floor_cents"], 200)
        self.assertEqual(policy["billing_tolerance_bps"], 100)
        self.assertEqual(policy["stalled_after_seconds"], 172800)


if __name__ == "__main__":
    unittest.main()
