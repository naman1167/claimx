from pydantic import BaseModel, field_validator
from typing import Optional, Dict, Any, List
from datetime import date, datetime
from decimal import Decimal
import uuid


class ClaimCreateRequest(BaseModel):
    claim_type: str
    description: str
    incident_date: date
    claim_amount: Decimal

    @field_validator("claim_amount")
    @classmethod
    def validate_amount(cls, v):
        if v <= 0:
            raise ValueError("Claim amount must be greater than zero")
        if v > 10_000_000:
            raise ValueError("Claim amount exceeds maximum allowed")
        return v

    @field_validator("description")
    @classmethod
    def validate_description(cls, v):
        v = v.strip()
        if len(v) < 20:
            raise ValueError("Description must be at least 20 characters")
        return v


class ClaimStatusUpdateRequest(BaseModel):
    status: str
    reason: Optional[str] = None


class ClaimApprovalRequest(BaseModel):
    approved_amount: Decimal
    reason: Optional[str] = None

    @field_validator("approved_amount")
    @classmethod
    def validate_approved_amount(cls, v):
        if v <= 0:
            raise ValueError("Approved amount must be greater than zero")
        return v


class ClaimRejectionRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, v):
        v = v.strip()
        if len(v) < 10:
            raise ValueError("Rejection reason must be at least 10 characters")
        return v


class ClaimAssignRequest(BaseModel):
    officer_id: uuid.UUID


class FraudRiskResponse(BaseModel):
    score: int
    label: str
    triggered_rules: List[str]


class ClaimDocumentResponse(BaseModel):
    id: uuid.UUID
    original_name: str
    mime_type: str
    file_size: int
    document_type: Optional[str]
    is_verified: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class ClaimNoteResponse(BaseModel):
    id: uuid.UUID
    note_type: str
    content: str
    is_visible_to_customer: bool
    author_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class ClaimStatusHistoryResponse(BaseModel):
    id: uuid.UUID
    from_status: Optional[str]
    to_status: str
    reason: Optional[str]
    changed_by: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}


class ClaimListResponse(BaseModel):
    id: uuid.UUID
    claim_number: str
    claim_type: str
    claim_amount: Decimal
    status: str
    fraud_risk_score: Optional[str]
    priority: str
    created_at: datetime
    customer_id: uuid.UUID

    model_config = {"from_attributes": True}


class ClaimDetailResponse(BaseModel):
    id: uuid.UUID
    claim_number: str
    customer_id: uuid.UUID
    assigned_officer_id: Optional[uuid.UUID]
    claim_type: str
    description: str
    incident_date: date
    claim_amount: Decimal
    approved_amount: Optional[Decimal]
    status: str
    fraud_risk_score: Optional[str]
    fraud_risk_details: Optional[Dict[str, Any]]
    priority: str
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime]
    documents: List[ClaimDocumentResponse] = []
    status_history: List[ClaimStatusHistoryResponse] = []

    model_config = {"from_attributes": True}
