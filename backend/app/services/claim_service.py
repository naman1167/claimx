from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from fastapi import HTTPException, status
from datetime import datetime, timezone
from typing import Optional, List
import uuid

from app.models import Claim, ClaimStatus, ClaimStatusHistory, User, RoleEnum
from app.schemas import ClaimCreateRequest, ClaimApprovalRequest, ClaimRejectionRequest
from app.services.fraud_service import fraud_service
from app.utils import generate_claim_number, get_logger

logger = get_logger(__name__)


class ClaimService:

    @staticmethod
    async def create_claim(
        data: ClaimCreateRequest,
        customer: User,
        db: AsyncSession,
    ) -> Claim:
        claim_number = generate_claim_number()
        claim = Claim(
            claim_number=claim_number,
            customer_id=customer.id,
            claim_type=data.claim_type,
            description=data.description,
            incident_date=data.incident_date,
            claim_amount=data.claim_amount,
            status=ClaimStatus.SUBMITTED,
        )
        db.add(claim)
        await db.flush()

        history = ClaimStatusHistory(
            claim_id=claim.id,
            changed_by=customer.id,
            from_status=None,
            to_status=ClaimStatus.SUBMITTED,
            reason="Claim submitted by customer",
        )
        db.add(history)

        logger.info(f"Created claim {claim_number} for customer {customer.id}")
        return claim

    @staticmethod
    async def get_claim_by_id(claim_id: str, db: AsyncSession) -> Claim:
        result = await db.execute(
            select(Claim).where(Claim.id == claim_id, Claim.deleted_at.is_(None))
        )
        claim = result.scalar_one_or_none()
        if not claim:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Claim not found")
        return claim

    @staticmethod
    async def assert_customer_owns_claim(claim: Claim, customer_id: str) -> None:
        if str(claim.customer_id) != str(customer_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    @staticmethod
    async def list_claims_for_customer(
        customer_id: str,
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[List[Claim], int]:
        base = select(Claim).where(
            Claim.customer_id == customer_id,
            Claim.deleted_at.is_(None),
        )
        count_result = await db.execute(select(func.count()).select_from(base.subquery()))
        total = count_result.scalar() or 0
        result = await db.execute(
            base.order_by(Claim.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return result.scalars().all(), total

    @staticmethod
    async def list_all_claims(
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
        status_filter: Optional[str] = None,
        officer_id: Optional[str] = None,
    ) -> tuple[List[Claim], int]:
        conditions = [Claim.deleted_at.is_(None)]
        if status_filter:
            conditions.append(Claim.status == status_filter)
        if officer_id:
            conditions.append(Claim.assigned_officer_id == officer_id)

        base = select(Claim).where(and_(*conditions))
        count_result = await db.execute(select(func.count()).select_from(base.subquery()))
        total = count_result.scalar() or 0
        result = await db.execute(
            base.order_by(Claim.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return result.scalars().all(), total

    @staticmethod
    async def update_status(
        claim: Claim,
        new_status: str,
        changed_by: User,
        reason: Optional[str],
        db: AsyncSession,
    ) -> Claim:
        if not ClaimStatus.can_transition(claim.status, new_status):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transition from {claim.status} to {new_status}",
            )

        old_status = claim.status
        claim.status = new_status

        if new_status in [ClaimStatus.APPROVED, ClaimStatus.REJECTED, ClaimStatus.SETTLED, ClaimStatus.CANCELLED]:
            claim.resolved_at = datetime.now(timezone.utc)

        history = ClaimStatusHistory(
            claim_id=claim.id,
            changed_by=changed_by.id,
            from_status=old_status,
            to_status=new_status,
            reason=reason,
        )
        db.add(history)

        # Trigger fraud analysis when entering FRAUD_ANALYSIS status
        if new_status == ClaimStatus.FRAUD_ANALYSIS:
            doc_count = len(claim.documents) if claim.documents else 0
            fraud_result = await fraud_service.analyze(
                claim_amount=claim.claim_amount,
                incident_date=claim.incident_date,
                customer_id=str(claim.customer_id),
                document_count=doc_count,
                db=db,
            )
            claim.fraud_risk_score = fraud_result.label
            claim.fraud_risk_details = {
                "score": fraud_result.score,
                "triggered_rules": fraud_result.triggered_rules,
                "raw_details": fraud_result.raw_details,
            }
            logger.info(f"Fraud analysis for {claim.claim_number}: {fraud_result.label} (score: {fraud_result.score})")

        logger.info(f"Claim {claim.claim_number}: {old_status} → {new_status} by {changed_by.email}")
        return claim

    @staticmethod
    async def approve_claim(
        claim: Claim,
        data: ClaimApprovalRequest,
        officer: User,
        db: AsyncSession,
    ) -> Claim:
        if claim.status != ClaimStatus.FRAUD_ANALYSIS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Claim must be in FRAUD_ANALYSIS status to approve",
            )
        claim.approved_amount = data.approved_amount
        return await ClaimService.update_status(claim, ClaimStatus.APPROVED, officer, data.reason, db)

    @staticmethod
    async def reject_claim(
        claim: Claim,
        data: ClaimRejectionRequest,
        officer: User,
        db: AsyncSession,
    ) -> Claim:
        if claim.status != ClaimStatus.FRAUD_ANALYSIS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Claim must be in FRAUD_ANALYSIS status to reject",
            )
        return await ClaimService.update_status(claim, ClaimStatus.REJECTED, officer, data.reason, db)

    @staticmethod
    async def assign_officer(
        claim: Claim,
        officer_id: str,
        assigner: User,
        db: AsyncSession,
    ) -> Claim:
        officer_result = await db.execute(
            select(User).where(User.id == officer_id, User.deleted_at.is_(None))
        )
        officer = officer_result.scalar_one_or_none()
        if not officer:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Officer not found")
        await db.refresh(officer, ["role"])
        if officer.role.name not in [RoleEnum.CLAIMS_OFFICER, RoleEnum.ADMIN]:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User is not a claims officer")

        claim.assigned_officer_id = officer_id
        return claim
