"""
Fraud Detection Service — Rule-based engine (Phase 1).

Architecture is interface-driven so Phase 2 can swap in an ML model
(SageMaker endpoint, scikit-learn, etc.) without touching the API layer.
"""
from dataclasses import dataclass, field
from decimal import Decimal
from datetime import date, datetime, timezone
from typing import List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models import Claim, ClaimStatus
from app.config import settings


@dataclass
class FraudAnalysisResult:
    score: int
    label: str
    triggered_rules: List[str] = field(default_factory=list)
    raw_details: Dict[str, Any] = field(default_factory=dict)


RISK_BANDS = [
    (0, 30, "LOW_RISK"),
    (31, 60, "MEDIUM_RISK"),
    (61, 100, "HIGH_RISK"),
]


def score_to_label(score: int) -> str:
    for low, high, label in RISK_BANDS:
        if low <= score <= high:
            return label
    return "HIGH_RISK"


class FraudDetectionService:
    """
    Pluggable fraud detection engine.
    Call analyze() to get a FraudAnalysisResult.
    Replace _run_rules() with an ML call to upgrade to AI fraud detection.
    """

    async def analyze(
        self,
        claim_amount: Decimal,
        incident_date: date,
        customer_id: str,
        document_count: int,
        db: AsyncSession,
    ) -> FraudAnalysisResult:
        score = 0
        triggered_rules: List[str] = []

        # Rule 1: High claim amount
        if float(claim_amount) >= settings.FRAUD_VERY_HIGH_AMOUNT_THRESHOLD:
            score += 60
            triggered_rules.append(f"VERY_HIGH_CLAIM_AMOUNT (>${settings.FRAUD_VERY_HIGH_AMOUNT_THRESHOLD:,.0f})")
        elif float(claim_amount) >= settings.FRAUD_HIGH_AMOUNT_THRESHOLD:
            score += 40
            triggered_rules.append(f"HIGH_CLAIM_AMOUNT (>${settings.FRAUD_HIGH_AMOUNT_THRESHOLD:,.0f})")

        # Rule 2: Recent account
        from app.models import User
        user_result = await db.execute(select(User).where(User.id == customer_id))
        user = user_result.scalar_one_or_none()
        if user:
            account_age_days = (datetime.now(timezone.utc) - user.created_at).days
            if account_age_days < settings.FRAUD_RECENT_ACCOUNT_DAYS:
                score += 30
                triggered_rules.append(f"RECENT_ACCOUNT (account age: {account_age_days} days)")

        # Rule 3: Multiple recent claims
        recent_claims_result = await db.execute(
            select(func.count(Claim.id)).where(
                Claim.customer_id == customer_id,
                Claim.status != ClaimStatus.CANCELLED,
                Claim.deleted_at.is_(None),
            )
        )
        recent_claims_count = recent_claims_result.scalar() or 0
        if recent_claims_count > settings.FRAUD_MULTIPLE_CLAIMS_COUNT:
            score += 35
            triggered_rules.append(f"MULTIPLE_CLAIMS (count: {recent_claims_count})")

        # Rule 4: Incident on weekend
        if incident_date.weekday() >= 5:
            score += 10
            triggered_rules.append("INCIDENT_ON_WEEKEND")

        # Rule 5: No documents uploaded
        if document_count == 0:
            score += 25
            triggered_rules.append("NO_DOCUMENTS_UPLOADED")

        # Rule 6: Round number amount
        if float(claim_amount) == int(claim_amount) and float(claim_amount) > 1000:
            score += 5
            triggered_rules.append("ROUND_NUMBER_CLAIM_AMOUNT")

        score = min(score, 100)
        label = score_to_label(score)

        return FraudAnalysisResult(
            score=score,
            label=label,
            triggered_rules=triggered_rules,
            raw_details={
                "claim_amount": str(claim_amount),
                "incident_date": str(incident_date),
                "document_count": document_count,
                "recent_claims_count": recent_claims_count,
            },
        )


fraud_service = FraudDetectionService()
