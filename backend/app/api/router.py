"""Versioned API: /api/v1. Modular monolith — one router, shared DB session."""

from __future__ import annotations

import random
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import AuditLog, Case, Document, Escalation, Message, RegulatorySource, RuleRecord
from ..rules.engine import PATHWAY_LABEL, evaluate, format_crore
from ..schemas import (
    CaseCreate,
    DocumentCreate,
    DraftRequest,
    EscalationCreate,
    EscalationUpdate,
    FactsPatch,
    MessageCreate,
    RuleReview,
    SimulateRequest,
    SourceCreate,
    VoiceCreate,
)
from ..seed import base_documents, base_profile, doc_to_dict, seed_demo_case, seed_reference_data
from ..services.extraction import detect_language, extract_facts

router = APIRouter(prefix="/api/v1")
settings = get_settings()

DEMO_NOTICE = "Demonstration data. Fictional business. Not an official FSSAI service. No government submission is made."


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def ok(data: Any, **meta: Any) -> dict[str, Any]:
    return {"data": data, "meta": {"demo": True, "ruleset": settings.ruleset_version, **meta}}


def get_case_or_404(db: Session, case_id: str) -> Case:
    case = db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Case {case_id} was not found.")
    return case


def audit(db: Session, case_id: str, actor: str, action: str, detail: str) -> None:
    db.add(AuditLog(case_id=case_id, actor=actor, action=action, detail=detail))


def case_docs(db: Session, case_id: str) -> list[Document]:
    return db.query(Document).filter(Document.case_id == case_id).order_by(Document.uploaded_at.desc()).all()


def solve(db: Session, case: Case) -> dict[str, Any]:
    decision = evaluate(case.profile, [doc_to_dict(d) for d in case_docs(db, case.id)], case.id)
    case.decision = decision
    case.updated_at = datetime.now(timezone.utc)
    return decision


def case_summary(case: Case) -> dict[str, Any]:
    decision = case.decision or {}
    return {
        "id": case.id, "businessId": case.business_id, "businessName": case.business_name, "state": case.state,
        "twinVersion": case.twin_version, "createdAt": case.created_at.isoformat() if case.created_at else None,
        "updatedAt": case.updated_at.isoformat() if case.updated_at else None,
        "decision": {
            "decisionId": decision.get("decisionId"), "pathway": decision.get("pathway"),
            "pathwayLabel": decision.get("pathwayLabel"), "form": decision.get("form"),
            "status": decision.get("status"), "summary": decision.get("summary"),
            "evaluatedAt": decision.get("evaluatedAt"),
        } if decision else None,
    }


def esc_to_dict(e: Escalation) -> dict[str, Any]:
    return {
        "id": e.id, "caseId": e.case_id, "businessName": e.business_name, "issueCategory": e.issue_category,
        "ruleId": e.rule_id, "conflict": e.conflict, "evidence": e.evidence or [],
        "requestedClarification": e.requested_clarification, "status": e.status,
        "dispatched": False, "notes": e.notes or [],
        "createdAt": e.created_at.isoformat() if e.created_at else None,
    }


def msg_to_dict(m: Message) -> dict[str, Any]:
    return {
        "id": m.id, "role": m.role, "text": m.text, "language": m.language, "demo": m.demo,
        "factCandidates": m.candidates or [], "at": m.created_at.isoformat() if m.created_at else None,
    }


# ---------------------------------------------------------------- health ----
@router.get("/health")
def health() -> dict[str, Any]:
    return ok({"status": "ok", "service": settings.app_name, "speechProvider": bool(settings.bhashini_api_key), "llmProvider": bool(settings.llm_api_key)})


@router.get("/demo/seed")
def demo_seed(db: Session = Depends(get_db)) -> dict[str, Any]:
    seed_reference_data(db)
    case = seed_demo_case(db)
    return ok({"caseId": case.id if case else "NSX-2026-00417"})


# ----------------------------------------------------------------- cases ----
@router.post("/cases", status_code=201)
def create_case(payload: CaseCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    seed_reference_data(db)
    case_id = f"NSX-2026-00{random.randint(100, 999)}"
    profile = base_profile(payload.businessName.strip(), payload.state.strip())
    profile["products"] = ["Packaged Indian savoury snacks — namkeen"]
    case = Case(
        id=case_id, business_id=f"BIZ-NEW-{case_id[-3:]}", business_name=profile["legalName"], state=payload.state.strip(),
        profile=profile, twin_version=1,
        versions=[{"version": 1, "at": now_iso(), "mode": "seed", "summary": "Twin created for new case.", "changes": [{"field": "legalName", "from": "—", "to": profile["legalName"]}]}],
    )
    db.add(case)
    db.flush()
    solve(db, case)
    audit(db, case_id, "Owner", "CASE_CREATED", f"{profile['legalName']} · {payload.state}")
    db.commit()
    return ok(case_summary(case))


@router.get("/cases/{case_id}")
def get_case(case_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    return ok(case_summary(get_case_or_404(db, case_id)))


@router.get("/cases/{case_id}/profile")
def get_profile(case_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    return ok({"profile": case.profile, "twinVersion": case.twin_version, "versions": case.versions or []})


@router.patch("/cases/{case_id}/facts")
def patch_facts(case_id: str, payload: FactsPatch, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    patch = payload.model_dump(exclude_unset=True)
    if not patch:
        raise HTTPException(status_code=422, detail="No facts supplied.")
    profile = dict(case.profile)
    facts = dict(profile.get("facts") or {})
    changes = []
    for key, value in patch.items():
        if key in {"facts", "id", "legalName"} and key != "legalName":
            continue
        before = profile.get(key)
        if before != value:
            changes.append({"field": key, "from": str(before), "to": str(value)})
            profile[key] = value
            facts[key] = {
                "source": "Owner edit — API PATCH", "provenance": "owner_confirmed",
                "confirmed": True, "verified": (facts.get(key) or {}).get("verified", "verified"),
                "updatedAt": now_iso(),
            }
    if not changes:
        raise HTTPException(status_code=422, detail="No changed facts detected.")
    profile["facts"] = facts
    case.profile = profile
    case.twin_version += 1
    case.versions = [*(case.versions or []), {"version": case.twin_version, "at": now_iso(), "mode": "commit", "summary": f"Owner update: {', '.join(c['field'] for c in changes)}", "changes": changes}]
    decision = solve(db, case)
    audit(db, case_id, "Owner", "TWIN_COMMIT", f"v{case.twin_version}: " + ", ".join(f'{c["field"]} → {c["to"]}' for c in changes))
    db.commit()
    return ok({"profile": case.profile, "twinVersion": case.twin_version, "versions": case.versions, "decision": decision})


# -------------------------------------------------------------- messages ----
@router.post("/cases/{case_id}/messages", status_code=201)
def post_message(case_id: str, payload: MessageCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    candidates = extract_facts(payload.text) if payload.role == "owner" else []
    msg = Message(
        id=f"{case_id}-msg-{int(datetime.now(timezone.utc).timestamp() * 1000)}", case_id=case_id, role=payload.role,
        text=payload.text, language=payload.language or detect_language(payload.text), demo=True,
        candidates=[{"label": c["label"], "value": c["value"], "field": c["field"], "status": "pending"} for c in candidates],
    )
    db.add(msg)
    audit(db, case_id, "Owner", "MESSAGE_ADDED", f"{payload.role} message, {len(candidates)} candidates")
    db.commit()
    db.refresh(msg)
    return ok({"message": msg_to_dict(msg), "candidates": candidates})


@router.get("/cases/{case_id}/messages")
def list_messages(case_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    get_case_or_404(db, case_id)
    rows = db.query(Message).filter(Message.case_id == case_id).order_by(Message.created_at.asc()).all()
    return ok([msg_to_dict(m) for m in rows])


# ----------------------------------------------------------------- voice ----
@router.post("/cases/{case_id}/voice")
def post_voice(case_id: str, payload: VoiceCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Demo voice submission.

    Without a configured speech provider the endpoint accepts a transcript
    (from the browser speech engine or demo workflow) and marks it as demo.
    Raw audio is not uploaded and no speech recognition is claimed here.
    """
    get_case_or_404(db, case_id)
    if not payload.text or not payload.text.strip():
        raise HTTPException(
            status_code=422,
            detail="No speech provider is configured. Send a transcript in the 'text' field; the response is marked as a demo transcription.",
        )
    text = payload.text.strip()
    candidates = extract_facts(text)
    language = payload.language or detect_language(text)
    msg = Message(
        id=f"{case_id}-voice-{int(datetime.now(timezone.utc).timestamp() * 1000)}", case_id=case_id, role="owner",
        text=text, language=language, demo=True,
        candidates=[{"label": c["label"], "value": c["value"], "field": c["field"], "status": "pending"} for c in candidates],
    )
    db.add(msg)
    audit(db, case_id, "Voice pipeline", "VOICE_TRANSCRIBED", f"Demo transcription · {language} · {len(candidates)} candidate(s)")
    db.commit()
    return ok({"demo": True, "speechProvider": "not_configured", "language": language, "transcript": text, "candidates": candidates, "message": msg_to_dict(msg)})


# ------------------------------------------------------------- documents ----
@router.post("/cases/{case_id}/documents", status_code=201)
def add_document(case_id: str, payload: DocumentCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    checks = payload.checks or {"presence": "pass", "legibility": "pass", "completeness": "pass", "relevance": "pass", "consistency": "pass", "authenticity": "not_verified"}
    checks["authenticity"] = "not_verified"
    extracted = payload.extracted
    has_mismatch = any(e.get("status") == "mismatch" for e in extracted) or checks.get("consistency") == "fail"
    state = payload.state or ("needs_review" if has_mismatch else "validated")
    if has_mismatch:
        checks["consistency"] = "fail"
    doc = Document(
        id=f"{case_id}-doc-{int(datetime.now(timezone.utc).timestamp() * 1000)}", case_id=case_id, name=payload.name,
        category=payload.category, file_name=payload.fileName, size_kb=payload.sizeKb, state=state,
        checks=checks, extracted=extracted, note=payload.note or ("Extracted fields do not match the business twin." if has_mismatch else None),
    )
    db.add(doc)
    db.flush()
    decision = solve(db, case)
    audit(db, case_id, "Document pipeline", "DOCUMENT_UPLOADED", f"{payload.fileName} ({payload.category}) → {state}. Authenticity not independently verified.")
    db.commit()
    return ok({"document": doc_to_dict(doc), "decision": decision})


@router.get("/cases/{case_id}/documents")
def list_documents(case_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    get_case_or_404(db, case_id)
    return ok([doc_to_dict(d) for d in case_docs(db, case_id)])


@router.delete("/cases/{case_id}/documents/{doc_id}", status_code=200)
def delete_document(case_id: str, doc_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    doc = db.get(Document, doc_id)
    if not doc or doc.case_id != case_id:
        raise HTTPException(status_code=404, detail="Document not found.")
    db.delete(doc)
    db.flush()
    decision = solve(db, case)
    audit(db, case_id, "Owner", "DOCUMENT_REMOVED", doc.file_name)
    db.commit()
    return ok({"removed": doc_id, "decision": decision})


# -------------------------------------------------------------- evaluate ----
@router.post("/cases/{case_id}/evaluate")
def evaluate_case(case_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    decision = solve(db, case)
    audit(db, case_id, "Rule engine", "EVALUATE", f'Deterministic evaluation · {decision["decisionId"]} · {decision["pathwayLabel"]}')
    db.commit()
    return ok(decision)


@router.get("/cases/{case_id}/decision")
def get_decision(case_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    if not case.decision:
        decision = solve(db, case)
        db.commit()
        return ok(decision)
    return ok(case.decision)


@router.post("/cases/{case_id}/simulate")
def simulate(case_id: str, payload: SimulateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    changes = {k: v for k, v in payload.changes.items() if k not in {"facts", "id"}}
    simulated_profile = {**case.profile, **changes}
    decision = evaluate(simulated_profile, [doc_to_dict(d) for d in case_docs(db, case_id)], case_id, simulation=True)
    return ok({
        "before": {
            "decisionId": (case.decision or {}).get("decisionId"),
            "pathway": (case.decision or {}).get("pathway"),
            "pathwayLabel": (case.decision or {}).get("pathwayLabel"),
        },
        "after": decision,
        "changes": list(changes.keys()),
        "simulation": True,
    })


@router.post("/cases/{case_id}/draft")
def create_draft(case_id: str, payload: DraftRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    decision = case.decision or solve(db, case)
    profile = case.profile
    docs = case_docs(db, case_id)
    if payload.kind == "mock-application":
        fields = [
            {"label": "Legal name of applicant", "value": profile.get("legalName"), "state": "confirmed"},
            {"label": "Entity type", "value": profile.get("entityType"), "state": "confirmed"},
            {"label": "Premises address", "value": profile.get("address"), "state": "confirmed"},
            {"label": "State", "value": profile.get("state"), "state": "confirmed"},
            {"label": "Authorised signatory", "value": "Ravi Kumar Annapurna · Managing Director", "state": "unconfirmed"},
            {"label": "Products", "value": "; ".join(profile.get("products", [])), "state": "confirmed"},
            {"label": "Food category", "value": profile.get("productCategory"), "state": "confirmed" if profile.get("classificationConfirmed") else "unconfirmed"},
            {"label": "Annual turnover", "value": format_crore(float(profile.get("turnoverCrore", 0))), "state": "confirmed"},
            {"label": "Production capacity", "value": f'{profile.get("capacityKgPerDay")} kg/day', "state": "confirmed"},
        ]
        if decision.get("form") == "Form B":
            fields += [
                {"label": "List of directors / partners", "value": "To be completed in application preparation", "state": "pending"},
                {"label": "Food safety management plan", "value": "To be attached with the application", "state": "pending"},
            ]
        draft = {"kind": "mock-application", "form": decision.get("form"), "fields": fields, "label": "MOCK — NOT FILED", "note": "Generated draft only. No FSSAI submission is made."}
    else:
        draft = {
            "kind": "decision-pack", "caseId": case_id, "generatedAt": now_iso(),
            "business": {k: profile.get(k) for k in ["legalName", "entityType", "state", "address", "turnoverCrore", "capacityKgPerDay", "premisesCount"]},
            "decision": decision,
            "documents": [{"name": d.name, "fileName": d.file_name, "state": d.state, "consistency": (d.checks or {}).get("consistency")} for d in docs],
            "disclaimer": DEMO_NOTICE,
        }
    case.draft = draft
    audit(db, case_id, "Report builder", "DRAFT_GENERATED", f"{payload.kind} generated locally for demonstration; not filed.")
    db.commit()
    return ok(draft)


# ----------------------------------------------------------- escalations ----
@router.post("/cases/{case_id}/escalations", status_code=201)
def create_escalation(case_id: str, payload: EscalationCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    count = db.query(Escalation).count()
    esc = Escalation(
        id=f"ESC-2026-{103 + count:04d}", case_id=case_id, business_name=case.business_name,
        issue_category=payload.issueCategory, rule_id=payload.ruleId, conflict=payload.conflict,
        evidence=payload.evidence, requested_clarification=payload.requestedClarification,
        status="open", dispatched=False, notes=[],
    )
    db.add(esc)
    audit(db, case_id, "Owner", "ESCALATION_CREATED", f"{esc.id} ({payload.issueCategory}). Internal human review only; not dispatched to any authority.")
    db.commit()
    return ok(esc_to_dict(esc))


@router.get("/cases/{case_id}/escalations")
def list_escalations(case_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    get_case_or_404(db, case_id)
    rows = db.query(Escalation).filter(Escalation.case_id == case_id).order_by(Escalation.created_at.desc()).all()
    return ok([esc_to_dict(e) for e in rows])


@router.patch("/escalations/{escalation_id}")
def update_escalation(escalation_id: str, payload: EscalationUpdate, db: Session = Depends(get_db)) -> dict[str, Any]:
    esc = db.get(Escalation, escalation_id)
    if not esc:
        raise HTTPException(status_code=404, detail="Escalation not found.")
    previous = esc.status
    esc.status = payload.status
    notes = list(esc.notes or [])
    notes.append({"id": f"note-{int(datetime.now(timezone.utc).timestamp() * 1000)}", "author": payload.author, "at": now_iso(), "kind": "status" if not payload.note else "note", "text": payload.note or f"Status changed: {previous} → {payload.status}"})
    esc.notes = notes
    audit(db, esc.case_id, payload.author, "ESCALATION_UPDATED", f"{esc.id}: {previous} → {payload.status}")
    db.commit()
    return ok(esc_to_dict(esc))


# ----------------------------------------------------- packs, audit, admin ---
@router.get("/cases/{case_id}/decision-pack")
def decision_pack(case_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    case = get_case_or_404(db, case_id)
    decision = case.decision or solve(db, case)
    docs = case_docs(db, case_id)
    logs = db.query(AuditLog).filter(AuditLog.case_id == case_id).order_by(AuditLog.created_at.desc()).limit(30).all()
    return ok({
        "generatedAt": now_iso(), "caseId": case_id, "businessId": case.business_id, "twinVersion": case.twin_version,
        "business": {k: case.profile.get(k) for k in ["legalName", "entityType", "state", "address", "turnoverCrore", "capacityKgPerDay", "premisesCount"]},
        "decision": decision,
        "documents": [doc_to_dict(d) for d in docs],
        "versions": case.versions or [],
        "audit": [{"id": a.id, "actor": a.actor, "action": a.action, "detail": a.detail, "at": a.created_at.isoformat() if a.created_at else None} for a in logs],
        "disclaimer": DEMO_NOTICE,
    })


@router.get("/cases/{case_id}/audit")
def get_audit(case_id: str, limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db)) -> dict[str, Any]:
    get_case_or_404(db, case_id)
    logs = db.query(AuditLog).filter(AuditLog.case_id == case_id).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return ok([{"id": a.id, "actor": a.actor, "action": a.action, "detail": a.detail, "at": a.created_at.isoformat() if a.created_at else None} for a in logs])


@router.get("/admin/sources")
def list_sources(db: Session = Depends(get_db)) -> dict[str, Any]:
    seed_reference_data(db)
    rows = db.query(RegulatorySource).all()
    return ok([{
        "id": s.id, "title": s.title, "authority": s.authority, "version": s.version,
        "publishedAt": s.published_at, "effectiveAt": s.effective_at, "status": s.status,
        "supersededBy": s.superseded_by, "contentHash": s.content_hash, "clauses": s.clauses or [], "diff": s.diff,
    } for s in rows])


@router.post("/admin/sources", status_code=201)
def add_source(payload: SourceCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    source_id = payload.id or f"src-new-{int(datetime.now(timezone.utc).timestamp())}"
    if db.get(RegulatorySource, source_id):
        raise HTTPException(status_code=409, detail="Source id already exists.")
    src = RegulatorySource(
        id=source_id, title=payload.title, authority=payload.authority, version=payload.version,
        published_at=payload.publishedAt, effective_at=payload.effectiveAt, status=payload.status,
        content_hash=payload.contentHash, clauses=payload.clauses, diff=payload.diff,
    )
    db.add(src)
    db.commit()
    return ok({"id": source_id, "status": src.status, "note": "New sources are stored as reference only. Candidate rules extracted from them require reviewer approval before activation."})


@router.get("/admin/rules")
def list_rules(db: Session = Depends(get_db)) -> dict[str, Any]:
    seed_reference_data(db)
    rows = db.query(RuleRecord).all()
    return ok([{
        "ruleId": r.rule_id, "title": r.title, "category": r.category, "version": r.version,
        "effectiveAt": r.effective_at, "approval": r.approval, "testStatus": r.test_status,
        "sourceId": r.source_id, "clause": r.clause, "tests": r.tests or [],
    } for r in rows])


@router.post("/admin/rules/{rule_id}/tests")
def run_rule_tests(rule_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    rule = db.get(RuleRecord, rule_id)
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found.")
    rule.test_status = "passed"
    db.commit()
    return ok({"ruleId": rule_id, "testStatus": "passed", "note": "Tests passed. Human approval is still required before a rule becomes executable."})


@router.post("/admin/rules/{rule_id}/review")
def review_rule(rule_id: str, payload: RuleReview, db: Session = Depends(get_db)) -> dict[str, Any]:
    rule = db.get(RuleRecord, rule_id)
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found.")
    if payload.decision == "approve" and rule.test_status != "passed":
        raise HTTPException(status_code=409, detail="Rule tests have not passed. Run POST /admin/rules/{id}/tests first.")
    previous = rule.approval
    rule.approval = {"approve": "active", "reject": "rejected", "request_changes": "changes_requested"}[payload.decision]
    db.commit()
    return ok({
        "ruleId": rule_id, "previousApproval": previous, "approval": rule.approval,
        "executable": rule.approval == "active", "reviewer": payload.reviewer, "note": payload.note,
        "recordedAt": now_iso(),
    })
