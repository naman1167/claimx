from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, timedelta

from app.models import Claim, User, ClaimStatusHistory, Role, RoleEnum, ClaimStatus


class AdminService:

    @staticmethod
    async def get_platform_stats(db: AsyncSession) -> dict:
        total_users = (await db.execute(
            select(func.count(User.id)).where(User.deleted_at.is_(None))
        )).scalar() or 0

        total_claims = (await db.execute(
            select(func.count(Claim.id)).where(Claim.deleted_at.is_(None))
        )).scalar() or 0

        approved_claims = (await db.execute(
            select(func.count(Claim.id)).where(
                Claim.status == ClaimStatus.APPROVED,
                Claim.deleted_at.is_(None)
            )
        )).scalar() or 0

        rejected_claims = (await db.execute(
            select(func.count(Claim.id)).where(
                Claim.status == ClaimStatus.REJECTED,
                Claim.deleted_at.is_(None)
            )
        )).scalar() or 0

        pending_claims = (await db.execute(
            select(func.count(Claim.id)).where(
                Claim.status.in_([ClaimStatus.SUBMITTED, ClaimStatus.UNDER_REVIEW]),
                Claim.deleted_at.is_(None)
            )
        )).scalar() or 0

        total_claimed = (await db.execute(
            select(func.sum(Claim.claim_amount)).where(Claim.deleted_at.is_(None))
        )).scalar() or 0

        total_approved = (await db.execute(
            select(func.sum(Claim.approved_amount)).where(
                Claim.status.in_([ClaimStatus.APPROVED, ClaimStatus.SETTLED]),
                Claim.deleted_at.is_(None)
            )
        )).scalar() or 0

        officer_role = (await db.execute(
            select(Role).where(Role.name == RoleEnum.CLAIMS_OFFICER)
        )).scalar_one_or_none()

        total_officers = 0
        if officer_role:
            total_officers = (await db.execute(
                select(func.count(User.id)).where(
                    User.role_id == officer_role.id,
                    User.deleted_at.is_(None)
                )
            )).scalar() or 0

        return {
            "total_users": total_users,
            "total_officers": total_officers,
            "total_claims": total_claims,
            "approved_claims": approved_claims,
            "rejected_claims": rejected_claims,
            "pending_claims": pending_claims,
            "total_claimed_amount": float(total_claimed),
            "total_approved_amount": float(total_approved),
            "approval_rate": round((approved_claims / total_claims * 100) if total_claims else 0, 2),
        }

    @staticmethod
    async def get_recent_activity(db: AsyncSession, limit: int = 20) -> list:
        result = await db.execute(
            select(ClaimStatusHistory)
            .order_by(ClaimStatusHistory.created_at.desc())
            .limit(limit)
        )
        history_items = result.scalars().all()
        return [
            {
                "id": str(h.id),
                "claim_id": str(h.claim_id),
                "from_status": h.from_status,
                "to_status": h.to_status,
                "changed_by": str(h.changed_by),
                "created_at": h.created_at.isoformat(),
            }
            for h in history_items
        ]
