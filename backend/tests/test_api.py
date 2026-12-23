"""API smoke tests against a throwaway SQLite database.

Run from backend/:  python -m unittest discover -s tests -v
"""

from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path

_TMP_DB = Path(tempfile.gettempdir()) / "niyamsetu_test_api.db"
if _TMP_DB.exists():
    _TMP_DB.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB.as_posix()}"
os.environ["ENVIRONMENT"] = "test"

from fastapi.testclient import TestClient  # noqa: E402

from app.database import engine  # noqa: E402
from app.main import app  # noqa: E402

CASE_ID = "NSX-2026-00417"


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._ctx = TestClient(app)
        cls.client = cls._ctx.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls._ctx.__exit__(None, None, None)
        engine.dispose()
        if _TMP_DB.exists():
            _TMP_DB.unlink()

    # ------------------------------------------------------------ helpers ---
    def get(self, path: str):
        return self.client.get(f"/api/v1{path}")

    def post(self, path: str, body=None):
        return self.client.post(f"/api/v1{path}", json=body if body is not None else {})

    def patch(self, path: str, body):
        return self.client.patch(f"/api/v1{path}", json=body)

    def data(self, res):
        self.assertLess(res.status_code, 300, res.text)
        body = res.json()
        self.assertTrue(body["meta"]["demo"])
        return body["data"]

    # -------------------------------------------------------------- tests ---
    def test_01_health_and_seeded_case(self) -> None:
        health = self.data(self.get("/health"))
        self.assertEqual(health["status"], "ok")
        self.assertFalse(health["speechProvider"])

        case = self.data(self.get(f"/cases/{CASE_ID}"))
        self.assertEqual(case["businessName"], "Annapurna Foods Pvt. Ltd.")
        self.assertEqual(case["decision"]["pathway"], "registration")
        self.assertEqual(case["decision"]["form"], "Form A")
        self.assertEqual(case["decision"]["status"], "conditional")

        docs = self.data(self.get(f"/cases/{CASE_ID}/documents"))
        self.assertEqual(len(docs), 7)
        self.assertTrue(all(d["checks"]["authenticity"] == "not_verified" for d in docs))

    def test_02_patch_facts_turnover_changes_pathway(self) -> None:
        res = self.patch(f"/cases/{CASE_ID}/facts", {"turnoverCrore": 2.0})
        out = self.data(res)
        self.assertEqual(out["decision"]["pathway"], "state")
        self.assertEqual(out["decision"]["form"], "Form B")
        self.assertEqual(out["profile"]["turnoverCrore"], 2.0)
        self.assertEqual(out["profile"]["facts"]["turnoverCrore"]["provenance"], "owner_confirmed")
        self.assertEqual(out["twinVersion"], 2)

        # Empty patch is rejected.
        self.assertEqual(self.patch(f"/cases/{CASE_ID}/facts", {}).status_code, 422)

        # Restore baseline.
        restored = self.data(self.patch(f"/cases/{CASE_ID}/facts", {"turnoverCrore": 1.2}))
        self.assertEqual(restored["decision"]["pathway"], "registration")

    def test_03_simulate_does_not_persist(self) -> None:
        before = self.data(self.get(f"/cases/{CASE_ID}/decision"))
        sim = self.data(self.post(f"/cases/{CASE_ID}/simulate", {"changes": {"turnoverCrore": 60}}))
        self.assertTrue(sim["simulation"])
        self.assertEqual(sim["after"]["pathway"], "central")
        self.assertTrue(sim["after"]["decisionId"].startswith("SIM-"))
        self.assertEqual(sim["before"]["pathway"], "registration")
        after = self.data(self.get(f"/cases/{CASE_ID}/decision"))
        self.assertEqual(before["decisionId"], after["decisionId"])
        self.assertEqual(after["pathway"], "registration")

    def test_04_document_mismatch_needs_review(self) -> None:
        res = self.post(f"/cases/{CASE_ID}/documents", {
            "name": "Premises Proof — Second Lease",
            "category": "premises",
            "fileName": "second_lease.pdf",
            "sizeKb": 300,
            "extracted": [{"label": "Premises address", "value": "Different address, Bengaluru.", "status": "mismatch"}],
        })
        out = self.data(res)
        self.assertEqual(out["document"]["state"], "needs_review")
        self.assertEqual(out["document"]["checks"]["consistency"], "fail")
        self.assertEqual(out["document"]["checks"]["authenticity"], "not_verified")
        self.assertEqual(out["decision"]["status"], "needs_clarification")

        removed = self.data(self.client.delete(f"/api/v1/cases/{CASE_ID}/documents/{out['document']['id']}"))
        self.assertEqual(removed["removed"], out["document"]["id"])
        self.assertEqual(removed["decision"]["status"], "conditional")

    def test_05_voice_demo_extraction_and_gate(self) -> None:
        self.assertEqual(self.post(f"/cases/{CASE_ID}/voice", {"text": "   "}).status_code, 422)

        out = self.data(self.post(f"/cases/{CASE_ID}/voice", {
            "text": "Nenu Hyderabad lo snacks manufacture chesthunna. Annual turnover two crore twenty lakhs undhi.",
        }))
        self.assertTrue(out["demo"])
        self.assertEqual(out["speechProvider"], "not_configured")
        self.assertEqual(out["language"], "English (India)")  # romanised Telugu is not script-detected
        fields = {c["field"]: c for c in out["candidates"]}
        self.assertEqual(fields["turnoverCrore"]["value"], "2.2")
        self.assertTrue(fields["turnoverCrore"]["needsConfirmation"])
        self.assertEqual(fields["state"]["value"], "Telangana")
        self.assertEqual(fields["activity"]["value"], "Food manufacturing")

        native = self.data(self.post(f"/cases/{CASE_ID}/voice", {"text": "నేను హైదరాబాద్‌లో స్నాక్స్ తయారు చేస్తున్నాను."}))
        self.assertEqual(native["language"], "Telugu")
        self.assertTrue(any(c["field"] == "activity" for c in native["candidates"]))

        msgs = self.data(self.get(f"/cases/{CASE_ID}/messages"))
        self.assertTrue(any(m["id"] == out["message"]["id"] for m in msgs))

    def test_06_escalation_pack_audit_and_draft(self) -> None:
        esc = self.data(self.post(f"/cases/{CASE_ID}/escalations", {
            "issueCategory": "Conflicting premises addresses (demo)",
            "ruleId": "R-FSSAI-010",
            "conflict": "Lease deed and layout plan show different premises addresses.",
            "evidence": ["Lease deed", "Layout plan"],
            "requestedClarification": "Which premises address is correct?",
        }))
        self.assertTrue(esc["id"].startswith("ESC-2026-"))
        self.assertFalse(esc["dispatched"])
        self.assertEqual(esc["status"], "open")

        updated = self.data(self.patch(f"/escalations/{esc['id']}", {
            "status": "under_review", "note": "Reviewer checking lease deed.",
        }))
        self.assertEqual(updated["status"], "under_review")
        self.assertEqual(len(updated["notes"]), 1)

        listed = self.data(self.get(f"/cases/{CASE_ID}/escalations"))
        self.assertTrue(any(e["id"] == esc["id"] for e in listed))

        pack = self.data(self.get(f"/cases/{CASE_ID}/decision-pack"))
        self.assertIn("Not an official FSSAI service", pack["disclaimer"])
        self.assertEqual(pack["caseId"], CASE_ID)
        self.assertTrue(len(pack["documents"]) >= 7)
        self.assertTrue(len(pack["audit"]) > 0)

        audit = self.data(self.get(f"/cases/{CASE_ID}/audit?limit=50"))
        self.assertTrue(any(a["action"] == "ESCALATION_CREATED" for a in audit))

        draft = self.data(self.post(f"/cases/{CASE_ID}/draft", {"kind": "mock-application"}))
        self.assertEqual(draft["label"], "MOCK — NOT FILED")
        self.assertEqual(draft["form"], "Form A")
        self.assertTrue(any(f["label"] == "Legal name of applicant" for f in draft["fields"]))

        decision_draft = self.data(self.post(f"/cases/{CASE_ID}/draft", {"kind": "decision-pack"}))
        self.assertEqual(decision_draft["kind"], "decision-pack")
        self.assertIn("disclaimer", decision_draft)

    def test_07_admin_sources_and_rule_review_gate(self) -> None:
        sources = self.data(self.get("/admin/sources"))
        self.assertGreaterEqual(len(sources), 6)
        self.assertTrue(any(s["status"] == "superseded" and s["supersededBy"] for s in sources))

        rules = self.data(self.get("/admin/rules"))
        pending = next(r for r in rules if r["ruleId"] == "R-FSSAI-031")
        self.assertNotEqual(pending["approval"], "active")

        blocked = self.post("/admin/rules/R-FSSAI-031/review", {"decision": "approve"})
        if pending["testStatus"] != "passed":
            self.assertEqual(blocked.status_code, 409)

        tests = self.data(self.post("/admin/rules/R-FSSAI-031/tests"))
        self.assertEqual(tests["testStatus"], "passed")

        approved = self.data(self.post("/admin/rules/R-FSSAI-031/review", {
            "decision": "approve", "note": "Reviewed demo clause.", "reviewer": "QA reviewer",
        }))
        self.assertEqual(approved["approval"], "active")
        self.assertTrue(approved["executable"])

        new_source = self.data(self.post("/admin/sources", {
            "title": "FSSAI draft clarification (demo)",
            "authority": "FSSAI (demo only)",
            "version": "draft-0.1",
            "publishedAt": "2026-12-20",
            "effectiveAt": "2027-01-01",
            "status": "under_review",
            "contentHash": "sha256:demo-new-source-0001",
        }))
        self.assertEqual(new_source["status"], "under_review")
        duplicate = self.post("/admin/sources", {
            "id": new_source["id"], "title": "Duplicate source demo", "authority": "FSSAI (demo only)",
            "version": "draft-0.1", "publishedAt": "2026-12-20", "effectiveAt": "2027-01-01",
            "contentHash": "sha256:demo-new-source-0001",
        })
        self.assertEqual(duplicate.status_code, 409)

    def test_08_new_case_and_not_found(self) -> None:
        created = self.post("/cases", {"businessName": "Demo Test Foods LLP", "state": "Telangana"})
        self.assertEqual(created.status_code, 201)
        case = created.json()["data"]
        self.assertTrue(case["id"].startswith("NSX-2026-"))
        self.assertEqual(case["businessName"], "Demo Test Foods LLP")
        self.assertIsNotNone(self.data(self.get(f"/cases/{case['id']}")))

        self.assertEqual(self.get("/cases/NSX-0000-00000").status_code, 404)
        self.assertEqual(self.get("/admin/rules/NOPE/tests").status_code, 405)
        self.assertEqual(self.post("/admin/rules/NOPE/tests").status_code, 404)


if __name__ == "__main__":
    unittest.main()
