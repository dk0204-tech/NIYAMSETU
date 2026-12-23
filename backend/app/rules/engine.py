"""Deterministic FSSAI general-manufacturing rules engine (demo).

The engine is pure: facts and documents in, a decision out. Precedence is
fixed: turnover band first, then special categories escalate the pathway
(milling >= State; proprietary / non-specified / import = Central). An LLM is
never part of this statutory determination.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from .sources import RULESET_VERSION, SOURCE_MAP

PATHWAY_LABEL = {
    "registration": "Registration",
    "state": "State Licence",
    "central": "Central Licence",
    "undetermined": "Not determined",
}

FORM_FOR = {
    "registration": "Form A",
    "state": "Form B",
    "central": "Form B",
    "undetermined": "Not determined",
}


def format_crore(value: float) -> str:
    if value >= 1:
        return f"₹{value:.1f} crore" if value % 1 == 0 else f"₹{value:.2f} crore"
    return f"₹{round(value * 100)} lakh"


def _fnv(payload: str) -> str:
    h = 0x811C9DC5
    for ch in payload:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08X}"


def _doc_for(docs: list[dict[str, Any]], category: str) -> dict[str, Any] | None:
    for d in docs:
        if d.get("category") == category:
            return d
    return None


def _doc_usable(doc: dict[str, Any] | None) -> str:
    if doc is None:
        return "missing"
    checks = doc.get("checks", {})
    if checks.get("consistency") == "fail" or checks.get("legibility") == "fail" or doc.get("state") == "needs_review":
        return "issue"
    return "ok"


def _rule(rule_id: str, title: str, version: str, status: str, conditions: list[dict[str, Any]], facts_used: list[str], outcome: str, source_id: str, clause: str) -> dict[str, Any]:
    return {
        "ruleId": rule_id,
        "title": title,
        "version": version,
        "status": status,
        "conditions": conditions,
        "factsUsed": facts_used,
        "outcome": outcome,
        "sourceId": source_id,
        "clause": clause,
    }


def evaluate(profile: dict[str, Any], documents: list[dict[str, Any]], case_id: str, simulation: bool = False, evaluated_at: str | None = None) -> dict[str, Any]:
    """Evaluate the approved ruleset. Identical logic to the frontend engine."""
    now = evaluated_at or datetime.now(timezone.utc).isoformat()
    t = float(profile.get("turnoverCrore", 0) or 0)
    ingredients = profile.get("ingredients", []) or []
    unresolved_ingredient = next((i for i in ingredients if i.get("classification") == "unresolved"), None)
    non_specified_ingredient = next((i for i in ingredients if i.get("classification") == "non_specified"), None)
    classification_resolved = bool(profile.get("classificationConfirmed")) and unresolved_ingredient is None and bool(profile.get("productCategory"))

    proprietary = bool(profile.get("proprietaryFood"))
    has_non_specified = bool(profile.get("nonSpecifiedIngredients")) or non_specified_ingredient is not None
    importing = bool(profile.get("importing"))
    exporting = bool(profile.get("exporting"))
    milling = bool(profile.get("milling"))
    premises_count = int(profile.get("premisesCount", 1) or 1)
    capacity = float(profile.get("capacityKgPerDay", 0) or 0)
    has_approval = bool(profile.get("hasProductApproval"))
    operating_states = profile.get("operatingStates", []) or []

    is_general = not (proprietary or bool(profile.get("nonSpecifiedIngredients")) or importing or non_specified_ingredient or milling)

    rules: list[dict[str, Any]] = []
    band = "registration" if t <= 1.5 else ("state" if t <= 50 else "central")

    rules.append(_rule(
        "R-FSSAI-001", "General manufacturing — Registration threshold", "2.1.0",
        "triggered" if is_general and t <= 1.5 else "not_triggered",
        [
            {"label": "General manufacturing category (no special condition)", "met": is_general},
            {"label": f"Annual turnover {format_crore(t)} ≤ ₹1.5 crore", "met": t <= 1.5},
        ],
        ["activity", "turnoverCrore", "proprietaryFood", "nonSpecifiedIngredients", "importing", "milling"],
        "Eligible for Registration (Form A)" if is_general and t <= 1.5 else "Registration band not applicable",
        "src-amendment-2023", "cl. 1",
    ))
    rules.append(_rule(
        "R-FSSAI-002", "General manufacturing — State licence band", "2.1.0",
        "triggered" if is_general and 1.5 < t <= 50 else "not_triggered",
        [
            {"label": "General manufacturing category", "met": is_general},
            {"label": f"Annual turnover {format_crore(t)} > ₹1.5 crore", "met": t > 1.5},
            {"label": f"Annual turnover {format_crore(t)} ≤ ₹50 crore", "met": t <= 50},
        ],
        ["activity", "turnoverCrore"],
        "Requires State Licence (Form B)" if is_general and 1.5 < t <= 50 else "State band not applicable",
        "src-amendment-2023", "cl. 1",
    ))
    rules.append(_rule(
        "R-FSSAI-003", "General manufacturing — Central licence band", "2.1.0",
        "triggered" if is_general and t > 50 else "not_triggered",
        [
            {"label": "General manufacturing category", "met": is_general},
            {"label": f"Annual turnover {format_crore(t)} > ₹50 crore", "met": t > 50},
        ],
        ["activity", "turnoverCrore"],
        "Requires Central Licence (Form B)" if is_general and t > 50 else "Central turnover band not applicable",
        "src-amendment-2023", "cl. 1",
    ))
    rules.append(_rule(
        "R-FSSAI-010", "Proprietary food — Central licence", "1.1.0",
        "triggered" if proprietary else "not_triggered",
        [{"label": "Product declared as proprietary food", "met": proprietary}],
        ["proprietaryFood"],
        "Central Licence required irrespective of turnover" if proprietary else "Not a proprietary food product",
        "src-proprietary", "cl. 1.4",
    ))
    rules.append(_rule(
        "R-FSSAI-011", "Non-specified ingredient — Central licence and product approval", "1.2.0",
        "triggered" if has_non_specified else "not_triggered",
        [
            {"label": "Non-specified ingredient present", "met": has_non_specified},
            {"label": "Separate product approval evidenced", "met": has_approval},
        ],
        ["ingredients", "nonSpecifiedIngredients", "hasProductApproval"],
        ("Central Licence required; product approval evidenced" if has_approval else "Central Licence required; product approval is an UNMET prerequisite") if has_non_specified else "No non-specified ingredient",
        "src-product-approval", "cl. 3.1",
    ))
    rules.append(_rule(
        "R-FSSAI-012", "Import activity — Central licence", "2.1.0",
        "triggered" if importing else "not_triggered",
        [{"label": "Business imports food into India", "met": importing}],
        ["importing"],
        "Central Licence required irrespective of turnover" if importing else "No import activity",
        "src-licensing", "cl. 4.2",
    ))
    rules.append(_rule(
        "R-FSSAI-013", "Grain / cereal / pulse milling — minimum State licence", "2.1.0",
        "triggered" if milling else "not_triggered",
        [
            {"label": "Grain / cereal / pulse milling activity", "met": milling},
            {"label": f"Annual turnover {format_crore(t)} below State band", "met": t <= 1.5},
        ],
        ["milling", "turnoverCrore"],
        ("Registration excluded; minimum State Licence applies to milling" if t <= 1.5 else "Milling unit retains State band or higher") if milling else "No milling activity",
        "src-licensing", "cl. 4.2",
    ))
    rules.append(_rule(
        "R-FSSAI-014", "Multiple premises — separate licence per premises", "1.0.0",
        "triggered" if premises_count > 1 else "not_triggered",
        [{"label": f"Operating premises = {premises_count} (> 1)", "met": premises_count > 1}],
        ["premisesCount", "operatingStates"],
        f"A separate licence is required for each of the {premises_count} premises; the pathway itself is unchanged" if premises_count > 1 else "Single premises; no multi-premises requirement",
        "src-licensing", "cl. 4.4",
    ))
    rules.append(_rule(
        "R-FSSAI-020", "Unresolved product classification — hold final determination", "1.0.0",
        "unresolved" if not classification_resolved else "not_triggered",
        [
            {"label": "Product classification confirmed", "met": bool(profile.get("classificationConfirmed"))},
            {"label": "No ingredient with unresolved classification", "met": unresolved_ingredient is None},
        ],
        ["classificationConfirmed", "productCategory", "ingredients"],
        (f'Classification is unresolved due to ingredient "{unresolved_ingredient["name"]}"; final pathway is held pending owner clarification' if unresolved_ingredient else "Classification is unresolved; final pathway is held pending owner clarification") if not classification_resolved else "Classification resolved; no hold on determination",
        "src-licensing", "cl. 4.2",
    ))
    rules.append(_rule(
        "R-FSSAI-021", "Export activity — export consignment conditions", "1.0.0",
        "triggered" if exporting else "not_triggered",
        [{"label": "Business exports food", "met": exporting}],
        ["exporting"],
        "Export consignments are subject to separate export conditions; domestic licence still applies" if exporting else "No export activity",
        "src-licensing", "cl. 4.2",
    ))

    # --- Pathway precedence ---
    pathway = band
    if milling and pathway == "registration":
        pathway = "state"
    if proprietary or has_non_specified or importing:
        pathway = "central"

    def req(req_id: str, name: str, description: str, applicability: str, status: str, clause: str, doc_category: str | None = None, source_id: str = "src-licensing", action_label: str | None = None) -> dict[str, Any]:
        return {
            "id": req_id, "name": name, "description": description, "applicability": applicability,
            "status": status, "sourceId": source_id, "clause": clause, "docCategory": doc_category, "actionLabel": action_label,
        }

    def doc_req(req_id: str, name: str, description: str, category: str, applicable: bool, clause: str, action_label: str) -> dict[str, Any]:
        if not applicable:
            return req(req_id, name, description, "not_applicable", "not_applicable", clause, category)
        check = _doc_usable(_doc_for(documents, category))
        status = "met" if check == "ok" else ("missing" if check == "missing" else "unresolved")
        return req(req_id, name, description, "applicable", status, clause, category, "src-licensing", action_label)

    layout_applicable = pathway != "registration" or capacity > 100
    licence_path = pathway != "registration"
    form = FORM_FOR[pathway]

    requirements: list[dict[str, Any]] = [
        req("REQ-APP", f"{form} application (mock preparation)", f"Structured draft of {form} populated from the business twin. No submission is made by NiyamSetu X.", "applicable", "pending", "cl. 4.1", "form", "src-licensing", "Open application preparation"),
        doc_req("REQ-ID", "Identity proof of authorised signatory", "PAN and identity proof of the person authorised to sign the application.", "identity", True, "cl. 4.5", "Upload or replace identity proof"),
        doc_req("REQ-PREM", "Proof of possession of premises (address must match)", "Registered lease deed, ownership proof or utility bill showing the declared premises address.", "premises", True, "cl. 4.5", "Resolve premises proof"),
        req("REQ-PRODUCT", "Product list and category declaration", "List of packaged snack products with the declared food category. Must be consistent with the confirmed classification.", "applicable", ("unresolved" if not classification_resolved else ("met" if _doc_usable(_doc_for(documents, "product_list")) == "ok" else "missing")), "cl. 4.1", "product_list", "src-licensing", "Confirm classification"),
        doc_req("REQ-LAYOUT", "Layout plan of the processing unit", "Plan showing processing area, storage, washing and sanitary facilities and raw-material flow.", "layout_plan", layout_applicable, "cl. 4.4", "Upload processing-unit layout"),
        doc_req("REQ-MACH", "Machinery and equipment list with capacity", "List of each processing unit (fryer, mixer, packaging line) with rated capacity.", "machinery", layout_applicable, "cl. 4.4", "Upload machinery and equipment details"),
        doc_req("REQ-WATER", "Water quality test report", "Recent potable water test report for the processing unit.", "water_test", "manufactur" in str(profile.get("activity", "")).lower(), "cl. 4.4", "Upload water test report"),
        doc_req("REQ-GST", "GST registration certificate", "GST certificate matching the legal name and registered address.", "gst", True, "cl. 4.5", "Upload GST certificate"),
        req("REQ-DIRECTORS", "List of directors / partners with address and ID", "Required for a licence application by a private limited company.", "applicable" if licence_path else "conditional", "pending" if licence_path else "not_applicable", "cl. 4.5", None, "src-licensing", "Complete in application preparation"),
        req("REQ-FSMS", "Food safety management plan", "Hygiene and food safety plan for the processing unit, required for a licence.", "applicable" if licence_path else "conditional", "pending" if licence_path else "not_applicable", "cl. 4.4", None, "src-licensing", "Complete in application preparation"),
    ]

    approval_met = has_approval or _doc_usable(_doc_for(documents, "product_approval")) == "ok"
    requirements.append(req("REQ-APPROVAL", "Separate product approval for non-specified food", "Prior approval of the Authority for the product containing the non-specified ingredient. This is a prerequisite, not a document upload.", "applicable" if has_non_specified else "not_applicable", ("met" if approval_met else "unmet") if has_non_specified else "not_applicable", "cl. 4.3", "product_approval", "src-product-approval", "Record product approval"))
    requirements.append(req("REQ-PROP", "Proprietary food formulation declaration", "Declaration of proprietary product formulation required with a Central Licence application.", "applicable" if proprietary else "not_applicable", "pending" if proprietary else "not_applicable", "cl. 1.4", None, "src-proprietary", "Complete in application preparation"))
    multi_unresolved = premises_count > 1 and len(operating_states) < premises_count
    requirements.append(req("REQ-MULTI", "Separate application for each additional premises", "Each operating premises needs its own licence. Declare the address of every premises before evaluation is final.", "applicable" if premises_count > 1 else "not_applicable", ("unresolved" if multi_unresolved else "pending") if premises_count > 1 else "not_applicable", "cl. 4.4", None, "src-licensing", "Declare premises in business twin"))
    requirements.append(req("REQ-IMPORT", "Import licence and IEC particulars", "Importer-exporter code and import licence details for imported food.", "applicable" if importing else "not_applicable", "pending" if importing else "not_applicable", "cl. 4.2", None, "src-licensing", "Complete in application preparation"))
    requirements.append(req("REQ-EXPORT", "Export consignment conditions declaration", "Export conditions apply to consignments; the domestic licence still applies.", "conditional" if exporting else "not_applicable", "pending" if exporting else "not_applicable", "cl. 4.2", None, "src-licensing", "Record export conditions"))
    requirements.append(req("REQ-MILLING", "Milling unit declaration (grain / cereal / pulse)", "Milling units require a minimum State Licence and a declaration of milling capacity.", "conditional" if milling else "not_applicable", "pending" if milling else "not_applicable", "cl. 4.2", None, "src-licensing", "Complete in application preparation"))

    missing_docs = [r["name"] for r in requirements if r["applicability"] == "applicable" and r["status"] == "missing"]
    unmet = [r["name"] for r in requirements if r["applicability"] == "applicable" and r["status"] == "unmet"]

    unresolved: list[str] = []
    if not profile.get("classificationConfirmed"):
        unresolved.append("Product classification has not been confirmed by the business owner.")
    if unresolved_ingredient is not None:
        unresolved.append(f'Ingredient "{unresolved_ingredient["name"]}" has no confirmed classification in the approved standards. Clarification is required before the final pathway is issued.')
    for r in requirements:
        if r["status"] == "unresolved":
            msg = f'Requirement "{r["name"]}" has a document conflict or an unresolved condition.'
            if msg not in unresolved:
                unresolved.append(msg)
    if multi_unresolved:
        unresolved.append(f"Operating states declared ({len(operating_states)}) do not cover all {premises_count} premises.")
    if exporting:
        unresolved.append("Export obligations are conditional and are not resolved by this domestic pathway.")

    pending_required = len([r for r in requirements if r["applicability"] == "applicable" and r["status"] == "pending"])
    open_requirement_count = len(missing_docs) + len(unmet) + pending_required
    has_blocking = len(unresolved) > 0
    decision_status = "needs_clarification" if has_blocking else ("conditional" if open_requirement_count else "determined")

    # --- Evidence ---
    evidence_ids = list(dict.fromkeys(r["sourceId"] for r in rules if r["status"] != "not_triggered")) or ["src-amendment-2023"]
    evidence: list[dict[str, Any]] = []
    for sid in evidence_ids:
        src = SOURCE_MAP.get(sid)
        if not src:
            continue
        rule_clauses = [r["clause"] for r in rules if r["status"] != "not_triggered" and r["sourceId"] == sid]
        clauses = [c for c in src["clauses"] if any(rc.find(c["id"]) >= 0 for rc in rule_clauses)] or src["clauses"][:1]
        for c in clauses:
            evidence.append({
                "sourceId": src["id"], "title": src["title"], "authority": src["authority"],
                "publishedAt": src["published_at"], "effectiveAt": src["effective_at"], "version": src["version"],
                "clause": f'cl. {c["id"]} · {c["heading"]}', "page": c["page"], "extract": c["text"],
                "status": "superseded" if src["status"] == "superseded" else "active",
            })

    # --- Decision trace ---
    triggered_count = len([r for r in rules if r["status"] == "triggered"])
    unresolved_rule_count = len([r for r in rules if r["status"] == "unresolved"])
    trace = [
        {
            "id": "trace-facts", "kind": "fact", "title": "Business facts", "status": "complete",
            "summary": f'{profile.get("entityType")} · {profile.get("state")} · turnover {format_crore(t)} · {premises_count} premises · {int(capacity)} kg/day',
            "details": [
                f'Legal name: {profile.get("legalName")}',
                f'Activity: {profile.get("activity")}',
                f'Product category: {profile.get("productCategory") or "Not classified"}',
                f'Importing: {"Yes" if importing else "No"} · Exporting: {"Yes" if exporting else "No"}',
                f'Proprietary food: {"Yes" if proprietary else "No"} · Non-specified ingredient: {"Yes" if has_non_specified else "No"}',
                f'Milling: {"Yes" if milling else "No"} · Product approval: {"Yes" if has_approval else "No"}',
            ],
        },
        {
            "id": "trace-classification", "kind": "classification", "title": "Classification",
            "summary": f'{profile.get("productCategory")} — classification confirmed by owner' if classification_resolved else "Classification unresolved — clarification pending",
            "status": "complete" if classification_resolved else "unresolved",
            "details": [
                f'Declared category: {profile.get("productCategory") or "—"}',
                f'Standardised product: {profile.get("productClassification")}',
                "Ingredients: " + (", ".join(f'{i["name"]} ({i["classification"].replace("_", " ")})' for i in ingredients) or "None declared"),
                f'Classification confirmed by owner: {"Yes" if profile.get("classificationConfirmed") else "No"}',
            ],
        },
        {
            "id": "trace-rules", "kind": "rule", "title": "Rule evaluation",
            "summary": f"{triggered_count} rules triggered · {unresolved_rule_count} unresolved · ruleset {RULESET_VERSION}",
            "status": "unresolved" if has_blocking else "complete",
            "details": [f'{r["ruleId"]} · {r["title"]} → {r["status"].replace("_", " ")}' for r in rules],
        },
        {
            "id": "trace-evidence", "kind": "evidence", "title": "Evidence",
            "summary": f"{len(evidence)} supporting extracts from {len(evidence_ids)} official source{'s' if len(evidence_ids) != 1 else ''}",
            "status": "complete",
            "details": [f'{e["sourceId"]} v{e["version"]} · {e["clause"]} · {e["page"]}' for e in evidence],
        },
        {
            "id": "trace-outcome", "kind": "outcome", "title": "Outcome",
            "summary": f'Candidate pathway: {PATHWAY_LABEL[pathway]} · {form} · {decision_status.replace("_", " ")}',
            "status": "blocked" if has_blocking else ("active" if open_requirement_count else "complete"),
            "details": [
                f'Candidate pathway: {PATHWAY_LABEL[pathway]}',
                f'Application form: {form}',
                "Missing documents: " + ("; ".join(missing_docs) if missing_docs else "No missing documents detected"),
                "Unmet prerequisites: " + ("; ".join(unmet) if unmet else "No unmet prerequisites"),
                "Unresolved: " + (" ".join(unresolved) if unresolved else "No unresolved conditions"),
            ],
        },
    ]

    basis = "::".join([
        case_id, RULESET_VERSION, str(profile.get("legalName")), str(profile.get("turnoverCrore")),
        str(profile.get("capacityKgPerDay")), str(premises_count), str(profile.get("classificationConfirmed")),
        str(proprietary), str(profile.get("nonSpecifiedIngredients")), str(has_approval),
        str(importing), str(exporting), str(milling), unresolved_ingredient["name"] if unresolved_ingredient else "",
        "|".join(sorted(f'{d.get("id")}:{d.get("state")}:{d.get("checks", {}).get("consistency")}' for d in documents)),
    ])
    decision_id = f'{"SIM" if simulation else "DEC"}-{_fnv(basis)}'

    if decision_status == "needs_clarification":
        summary = f"Candidate pathway is {PATHWAY_LABEL[pathway]}, but the final determination is held: {unresolved[0]}"
    elif decision_status == "conditional":
        summary = f"Candidate pathway is {PATHWAY_LABEL[pathway]} ({form}). {open_requirement_count} requirement(s) remain open."
    else:
        summary = f"Candidate pathway is {PATHWAY_LABEL[pathway]} ({form}). All tracked requirements are met."

    return {
        "decisionId": decision_id,
        "caseId": case_id,
        "evaluatedAt": now,
        "rulesetVersion": RULESET_VERSION,
        "pathway": pathway,
        "pathwayLabel": PATHWAY_LABEL[pathway],
        "form": form,
        "status": decision_status,
        "summary": summary,
        "rules": rules,
        "requirements": requirements,
        "missingDocs": missing_docs,
        "unmet": unmet,
        "unresolved": unresolved,
        "trace": trace,
        "evidence": evidence,
        "simulation": simulation,
    }
