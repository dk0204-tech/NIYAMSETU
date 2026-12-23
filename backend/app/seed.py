"""Demo seed data: fictional business, documents and reference corpus."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from .models import AuditLog, Case, Document, Message, RegulatorySource, RuleRecord
from .rules.engine import evaluate
from .rules.sources import RULE_REGISTRY, SOURCES

NOW = "2026-12-23T09:40:00.000Z"


def _fact(source: str, provenance: str, confirmed: bool, verified: str = "verified") -> dict[str, Any]:
    return {"source": source, "provenance": provenance, "confirmed": confirmed, "verified": verified, "updatedAt": "2026-12-18T10:15:00.000Z"}


def base_profile(legal_name: str = "Annapurna Foods Pvt. Ltd.", state: str = "Telangana") -> dict[str, Any]:
    return {
        "legalName": legal_name,
        "entityType": "Private Limited Company",
        "registrationNumber": "CIN U15490TG2024PTC000000 (demo)",
        "state": state,
        "address": f"Demo Industrial Premises, {state}.",
        "activity": "Food manufacturing",
        "products": ["Packaged Indian savoury snacks — namkeen", "Mixture and sev"],
        "productCategory": "General Manufacturing — Standardised Packaged Snacks",
        "productClassification": "Standardised food (savoury snacks, category 14.2.1)",
        "classificationConfirmed": True,
        "ingredients": [
            {"name": "Rice flour", "classification": "standardised"},
            {"name": "Gram flour (besan)", "classification": "standardised"},
            {"name": "Edible vegetable oil", "classification": "standardised"},
            {"name": "Spices and salt", "classification": "standardised"},
        ],
        "turnoverCrore": 1.2,
        "capacityKgPerDay": 300,
        "premisesCount": 1,
        "operatingStates": [state],
        "importing": False,
        "exporting": False,
        "proprietaryFood": False,
        "nonSpecifiedIngredients": False,
        "hasProductApproval": False,
        "milling": False,
        "facts": {
            "legalName": _fact("Business registration (demo document)", "document_extracted", True),
            "entityType": _fact("Business registration (demo document)", "document_extracted", True),
            "turnoverCrore": _fact("Owner statement — voice consultation, 18 Dec 2026", "owner_confirmed", True, "unverified"),
            "capacityKgPerDay": _fact("Machinery & equipment list", "document_extracted", True),
            "premisesCount": _fact("Owner statement — voice consultation, 18 Dec 2026", "owner_confirmed", True),
            "state": _fact("Premises proof — lease deed", "document_extracted", True),
            "address": _fact("Premises proof — lease deed", "document_extracted", True),
            "activity": _fact("Owner statement — voice consultation", "owner_confirmed", True),
            "productCategory": _fact("Product list declaration + deterministic classifier", "inferred", True, "unverified"),
            "classificationConfirmed": _fact("Owner confirmation, 18 Dec 2026", "owner_confirmed", True),
            "ingredients": _fact("Product list declaration", "document_extracted", True),
            "importing": _fact("Owner statement — voice consultation", "owner_confirmed", True),
            "exporting": _fact("Owner statement — voice consultation", "owner_confirmed", True),
            "proprietaryFood": _fact("Deterministic classifier from product declaration", "inferred", False, "unverified"),
            "nonSpecifiedIngredients": _fact("Deterministic classifier from ingredient list", "inferred", False, "unverified"),
            "milling": _fact("Deterministic classifier from activity", "inferred", False, "unverified"),
        },
    }


def _checks() -> dict[str, str]:
    return {"presence": "pass", "legibility": "pass", "completeness": "pass", "relevance": "pass", "consistency": "pass", "authenticity": "not_verified"}


def base_documents(case_id: str) -> list[Document]:
    items = [
        ("doc-id", "Authorised Signatory ID Proof", "identity", "authorised_signatory_pan_aadhaar.pdf", 412, [
            {"label": "Name", "value": "Ravi Kumar Annapurna", "status": "match"},
            {"label": "Role", "value": "Managing Director", "status": "match"},
        ]),
        ("doc-premises", "Premises Proof — Registered Lease Deed", "premises", "lease_deed_premises.pdf", 1284, [
            {"label": "Premises address", "value": "Demo Industrial Premises, Telangana.", "status": "match"},
            {"label": "Lessor", "value": "Demo Industrial Estates (fictional)", "status": "match"},
        ]),
        ("doc-product", "Product List & Category Declaration", "product_list", "product_list_declaration.pdf", 268, [
            {"label": "Products", "value": "Packaged Indian savoury snacks — namkeen, mixture and sev", "status": "match"},
            {"label": "Food category", "value": "14.2.1 — Namkeen / savoury snacks (standardised)", "status": "match"},
        ]),
        ("doc-layout", "Processing Unit Layout Plan", "layout_plan", "processing_unit_layout.pdf", 842, [
            {"label": "Unit", "value": "Demo Industrial Premises, Telangana.", "status": "match"},
            {"label": "Processing area", "value": "1,850 sq ft", "status": "match"},
        ]),
        ("doc-machinery", "Machinery & Equipment List", "machinery", "machinery_equipment_list.pdf", 356, [
            {"label": "Batch fryer", "value": "2 units · 120 kg/batch (demo)", "status": "match"},
            {"label": "Rated capacity", "value": "300 kg/day", "status": "match"},
        ]),
        ("doc-gst", "GST Registration Certificate", "gst", "gst_registration_certificate.pdf", 524, [
            {"label": "Legal name", "value": "Annapurna Foods Pvt. Ltd.", "status": "match"},
            {"label": "GSTIN", "value": "36AAECA1234F1Z5 (demo)", "status": "match"},
        ]),
        ("doc-water", "Water Quality Test Report", "water_test", "water_quality_test_report.pdf", 610, [
            {"label": "Sample source", "value": "Borewell — processing unit", "status": "match"},
            {"label": "Result", "value": "Potable — within IS 10500 limits (demo)", "status": "match"},
        ]),
    ]
    return [
        Document(
            id=f"{case_id}-{doc_id}", case_id=case_id, name=name, category=cat, file_name=file_name,
            size_kb=size, state="validated", checks=_checks(), extracted=extracted,
            uploaded_at=datetime(2026, 12, 18, 10, 20, tzinfo=timezone.utc),
        )
        for doc_id, name, cat, file_name, size, extracted in items
    ]


def seed_reference_data(db: Session) -> None:
    if db.query(RegulatorySource).count() == 0:
        for s in SOURCES:
            db.add(RegulatorySource(
                id=s["id"], title=s["title"], authority=s["authority"], version=s["version"],
                published_at=s["published_at"], effective_at=s["effective_at"], status=s["status"],
                superseded_by=s.get("superseded_by"), content_hash=s["content_hash"],
                clauses=s["clauses"], diff=s.get("diff"),
            ))
    if db.query(RuleRecord).count() == 0:
        for r in RULE_REGISTRY:
            db.add(RuleRecord(**r))
    db.commit()


def seed_demo_case(db: Session) -> Case | None:
    case_id = "NSX-2026-00417"
    existing = db.get(Case, case_id)
    if existing:
        return existing
    profile = base_profile()
    docs = base_documents(case_id)
    decision = evaluate(profile, [doc_to_dict(d) for d in docs], case_id)
    case = Case(
        id=case_id, business_id="BIZ-ANP-001", business_name=profile["legalName"], state=profile["state"],
        profile=profile, twin_version=1,
        versions=[{
            "version": 1, "at": "2026-12-18T10:45:00.000Z", "mode": "seed",
            "summary": "Initial twin created from voice consultation and uploaded documents.",
            "changes": [
                {"field": "legalName", "from": "—", "to": profile["legalName"]},
                {"field": "turnoverCrore", "from": "—", "to": "₹1.2 crore"},
                {"field": "capacityKgPerDay", "from": "—", "to": "300 kg/day"},
            ],
        }],
        decision=decision,
    )
    db.add(case)
    for d in docs:
        db.add(d)
    db.add(Message(
        id=f"{case_id}-msg-0", case_id=case_id, role="system",
        text="Demo transcription workspace. No live speech-recognition or voice provider credentials are connected, so recordings use the labelled demonstration workflow.",
        language=None, demo=True, candidates=[],
    ))
    db.add(Message(
        id=f"{case_id}-msg-1", case_id=case_id, role="niyamsetu",
        text="Namaste. I am NiyamSetu X. Tell me about your business in Telugu, Hindi, English, or a mix. For example: “Anna, nenu Hyderabad lo snacks manufacture chesthunna. Annual turnover one crore twenty lakhs undhi.”",
        language="en-IN", demo=True, candidates=[],
    ))
    db.add(AuditLog(case_id=case_id, actor="System", action="CASE_SEEDED", detail="Seeded Annapurna Foods Pvt. Ltd. with seven validated documents."))
    db.add(AuditLog(case_id=case_id, actor="Rule engine", action="EVALUATE", detail=f'Ruleset {decision["rulesetVersion"]}, deterministic. Result: {decision["pathwayLabel"]}.'))
    db.commit()
    return case


def doc_to_dict(d: Document) -> dict[str, Any]:
    return {
        "id": d.id, "name": d.name, "category": d.category, "fileName": d.file_name, "sizeKb": d.size_kb,
        "state": d.state, "checks": d.checks or {}, "extracted": d.extracted or [], "note": d.note,
        "uploadedAt": d.uploaded_at.isoformat() if d.uploaded_at else None,
    }
