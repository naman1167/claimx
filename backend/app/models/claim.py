from sqlalchemy import Column, String, Text, Date, DateTime, Numeric, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import uuid

from app.database.base import Base


class ClaimStatus:
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    DOCUMENT_VERIFICATION = "DOCUMENT_VERIFICATION"
    FRAUD_ANALYSIS = "FRAUD_ANALYSIS"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    SETTLED = "SETTLED"
    CANCELLED = "CANCELLED"

    VALID_TRANSITIONS = {
        SUBMITTED: [UNDER_REVIEW, CANCELLED],
        UNDER_REVIEW: [DOCUMENT_VERIFICATION, CANCELLED],
        DOCUMENT_VERIFICATION: [FRAUD_ANALYSIS, UNDER_REVIEW],
        FRAUD_ANALYSIS: [APPROVED, REJECTED],
        APPROVED: [SETTLED],
        REJECTED: [],
        SETTLED: [],
        CANCELLED: [],
    }

    @classmethod
    def can_transition(cls, from_status: str, to_status: str) -> bool:
        return to_status in cls.VALID_TRANSITIONS.get(from_status, [])


class ClaimPriority:
    LOW = "LOW"
    NORMAL = "NORMAL"
    HIGH = "HIGH"
    URGENT = "URGENT"


class FraudRisk:
    UNKNOWN = "UNKNOWN"
    LOW = "LOW_RISK"
    MEDIUM = "MEDIUM_RISK"
    HIGH = "HIGH_RISK"


class Claim(Base):
    __tablename__ = "claims"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    claim_number = Column(String(20), unique=True, nullable=False, index=True)
    customer_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    assigned_officer_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True)

    claim_type = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)
    incident_date = Column(Date, nullable=False)
    claim_amount = Column(Numeric(15, 2), nullable=False)
    approved_amount = Column(Numeric(15, 2), nullable=True)

    status = Column(String(50), nullable=False, default=ClaimStatus.SUBMITTED, index=True)
    fraud_risk_score = Column(String(20), nullable=True, default=FraudRisk.UNKNOWN)
    fraud_risk_details = Column(JSONB, nullable=True)
    priority = Column(String(20), nullable=False, default=ClaimPriority.NORMAL)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    customer = relationship("User", foreign_keys=[customer_id], back_populates="submitted_claims")
    assigned_officer = relationship("User", foreign_keys=[assigned_officer_id], back_populates="assigned_claims")
    documents = relationship("ClaimDocument", back_populates="claim", cascade="all, delete-orphan")
    notes = relationship("ClaimNote", back_populates="claim", cascade="all, delete-orphan")
    status_history = relationship("ClaimStatusHistory", back_populates="claim", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Claim {self.claim_number} [{self.status}]>"
