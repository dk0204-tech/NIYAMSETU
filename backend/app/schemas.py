from typing import Any, Literal

from pydantic import BaseModel, Field


class CaseCreate(BaseModel):
    businessName: str = Field(min_length=3, max_length=200)
    state: str = Field(default="Telangana", min_length=2, max_length=80)


class FactsPatch(BaseModel):
    model_config = {"extra": "allow"}


class MessageCreate(BaseModel):
    role: Literal["owner", "niyamsetu", "system"] = "owner"
    text: str = Field(min_length=2, max_length=4000)
    language: str | None = None


class VoiceCreate(BaseModel):
    """Demo voice submission. Real audio is not processed without a speech provider."""

    text: str | None = Field(default=None, max_length=4000)
    language: str | None = None
    demo: bool = True


class DocumentCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    category: str = Field(min_length=2, max_length=40)
    fileName: str = Field(min_length=3, max_length=260)
    sizeKb: int = Field(default=1, ge=0, le=10240)
    extracted: list[dict[str, Any]] = []
    checks: dict[str, Any] | None = None
    state: Literal["uploaded", "processing", "extracted", "compared", "validated", "needs_review"] | None = None
    note: str | None = None


class SimulateRequest(BaseModel):
    changes: dict[str, Any] = {}


class DraftRequest(BaseModel):
    kind: Literal["decision-pack", "mock-application"] = "decision-pack"


class EscalationCreate(BaseModel):
    issueCategory: str = Field(min_length=3, max_length=160)
    ruleId: str = Field(min_length=3, max_length=40)
    conflict: str = Field(min_length=10, max_length=4000)
    evidence: list[str] = []
    requestedClarification: str = Field(min_length=5, max_length=2000)


class EscalationUpdate(BaseModel):
    status: Literal["open", "under_review", "returned", "resolved"]
    note: str | None = None
    author: str = "Regulatory reviewer (demo)"


class SourceCreate(BaseModel):
    id: str | None = None
    title: str = Field(min_length=5, max_length=300)
    authority: str = Field(min_length=3, max_length=200)
    version: str = Field(min_length=1, max_length=40)
    publishedAt: str
    effectiveAt: str
    status: Literal["active", "superseded", "under_review"] = "under_review"
    contentHash: str = Field(min_length=8, max_length=140)
    clauses: list[dict[str, Any]] = []
    diff: dict[str, Any] | None = None


class RuleReview(BaseModel):
    decision: Literal["approve", "reject", "request_changes"]
    note: str | None = Field(default=None, max_length=2000)
    reviewer: str = "Regulatory reviewer (demo)"
