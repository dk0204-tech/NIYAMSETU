"""Deterministic rule-engine tests. Run: python -m unittest discover -s tests"""

import copy
import unittest

from app.rules.engine import evaluate
from app.seed import base_documents, base_profile, doc_to_dict


def docs():
    return [doc_to_dict(d) for d in base_documents("TEST-CASE")]


class EngineTests(unittest.TestCase):
    def setUp(self) -> None:
        self.profile = base_profile()

    def test_baseline_is_registration(self) -> None:
        d = evaluate(self.profile, docs(), "TEST-CASE")
        self.assertEqual(d["pathway"], "registration")
        self.assertEqual(d["form"], "Form A")
        self.assertEqual(d["status"], "conditional")  # application preparation still pending
        self.assertIn("R-FSSAI-001", [r["ruleId"] for r in d["rules"] if r["status"] == "triggered"])

    def test_s1_turnover_two_crore_is_state_licence(self) -> None:
        p = copy.deepcopy(self.profile)
        p["turnoverCrore"] = 2.0
        d = evaluate(p, docs(), "TEST-CASE")
        self.assertEqual(d["pathway"], "state")
        self.assertEqual(d["form"], "Form B")
        triggered = [r["ruleId"] for r in d["rules"] if r["status"] == "triggered"]
        self.assertIn("R-FSSAI-002", triggered)
        self.assertNotIn("R-FSSAI-001", triggered)

    def test_boundary_1_5_crore_stays_registration(self) -> None:
        p = copy.deepcopy(self.profile)
        p["turnoverCrore"] = 1.5
        self.assertEqual(evaluate(p, docs(), "T")["pathway"], "registration")

    def test_above_50_crore_is_central(self) -> None:
        p = copy.deepcopy(self.profile)
        p["turnoverCrore"] = 50.1
        self.assertEqual(evaluate(p, docs(), "T")["pathway"], "central")

    def test_s2_missing_documents(self) -> None:
        kept = [d for d in docs() if d["category"] not in ("layout_plan", "machinery")]
        d = evaluate(self.profile, kept, "TEST-CASE")
        self.assertEqual(d["pathway"], "registration")
        self.assertTrue(any("Layout plan" in m for m in d["missingDocs"]))
        self.assertTrue(any("Machinery" in m for m in d["missingDocs"]))

    def test_s3_unresolved_classification_holds_determination(self) -> None:
        p = copy.deepcopy(self.profile)
        p["classificationConfirmed"] = False
        p["ingredients"].append({"name": "Moringa leaf protein isolate (demo)", "classification": "unresolved"})
        d = evaluate(p, docs(), "TEST-CASE")
        self.assertEqual(d["status"], "needs_clarification")
        self.assertTrue(any("Moringa" in u for u in d["unresolved"]))

    def test_s4_non_specified_without_approval_is_unmet_prerequisite(self) -> None:
        p = copy.deepcopy(self.profile)
        p["proprietaryFood"] = True
        p["nonSpecifiedIngredients"] = True
        p["hasProductApproval"] = False
        p["ingredients"].append({"name": "Non-specified botanical extract (demo)", "classification": "non_specified"})
        d = evaluate(p, docs(), "TEST-CASE")
        self.assertEqual(d["pathway"], "central")
        self.assertTrue(any("product approval" in u.lower() for u in d["unmet"]))
        self.assertEqual(d["status"], "conditional")

    def test_s5_conflicting_premises_address_is_unresolved(self) -> None:
        ds = docs()
        for doc in ds:
            if doc["category"] == "premises":
                doc["state"] = "needs_review"
                doc["checks"]["consistency"] = "fail"
        d = evaluate(self.profile, ds, "TEST-CASE")
        self.assertEqual(d["status"], "needs_clarification")
        self.assertTrue(any("Proof of possession" in u for u in d["unresolved"]))

    def test_milling_minimum_state(self) -> None:
        p = copy.deepcopy(self.profile)
        p["milling"] = True
        self.assertEqual(evaluate(p, docs(), "T")["pathway"], "state")

    def test_multiple_premises_does_not_change_pathway(self) -> None:
        p = copy.deepcopy(self.profile)
        p["premisesCount"] = 2
        p["operatingStates"] = ["Telangana"]
        d = evaluate(p, docs(), "T")
        self.assertEqual(d["pathway"], "registration")
        self.assertEqual(d["status"], "needs_clarification")  # undeclared second premises state

    def test_decision_id_is_deterministic_and_simulation_prefixed(self) -> None:
        a = evaluate(self.profile, docs(), "T")
        b = evaluate(self.profile, docs(), "T")
        self.assertEqual(a["decisionId"], b["decisionId"])
        sim = evaluate(self.profile, docs(), "T", simulation=True)
        self.assertTrue(sim["decisionId"].startswith("SIM-"))

    def test_exporting_does_not_force_central(self) -> None:
        p = copy.deepcopy(self.profile)
        p["exporting"] = True
        d = evaluate(p, docs(), "T")
        self.assertEqual(d["pathway"], "registration")
        self.assertEqual(d["status"], "needs_clarification")  # conditional export conditions flagged


if __name__ == "__main__":
    unittest.main()
