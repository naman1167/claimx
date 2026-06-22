from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from math import ceil
from typing import Optional

from app.database import get_db
from app.middleware import get_current_user, require_customer, require_officer_or_admin
from app.models import User, RoleEnum
from app.schemas import (
    ClaimCreateRequest, ClaimStatusUpdateRequest, ClaimApprovalRequest,
    ClaimRejectionRequest, ClaimAssignRequest, ClaimListResponse,
    ClaimDetailResponse, ClaimStatusHistoryResponse,
    MessageResponse, PaginatedResponse
)
from app.services import ClaimService

router = APIRouter(prefix="/claims", tags=["Claims"])


@router.post("", response_model=ClaimDetailResponse, status_code=201)
async def create_claim(
    data: ClaimCreateRequest,
    current_user: User = Depends(require_customer),
    db: AsyncSession = Depends(get_db),
):
    """Submit a new insurance claim. Customer only."""
    claim = await ClaimService.create_claim(data, current_user, db)
    await db.refresh(claim, ["documents", "status_history"])
    return claim


@router.get("/my", response_model=PaginatedResponse[ClaimListResponse])
async def my_claims(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_customer),
    db: AsyncSession = Depends(get_db),
):
    """Get current customer's claim list."""
    claims, total = await ClaimService.list_claims_for_customer(
        str(current_user.id), db, page, page_size
    )
    return PaginatedResponse(
        items=claims,
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size),
    )


@router.get("", response_model=PaginatedResponse[ClaimListResponse])
async def list_claims(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: Optional[str] = Query(None),
    officer_id: Optional[str] = Query(None),
    current_user: User = Depends(require_officer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all claims. Officer/Admin only."""
    claims, total = await ClaimService.list_all_claims(db, page, page_size, status, officer_id)
    return PaginatedResponse(
        items=claims,
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size),
    )


@router.get("/{claim_id}", response_model=ClaimDetailResponse)
async def get_claim(
    claim_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get claim details. Customers can only view their own claims."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    await db.refresh(current_user, ["role"])
    if current_user.role.name == RoleEnum.CUSTOMER:
        await ClaimService.assert_customer_owns_claim(claim, str(current_user.id))
    await db.refresh(claim, ["documents", "status_history"])
    return claim


@router.put("/{claim_id}/status", response_model=ClaimDetailResponse)
async def update_status(
    claim_id: str,
    data: ClaimStatusUpdateRequest,
    current_user: User = Depends(require_officer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Update claim status through the workflow. Officer/Admin only."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    await db.refresh(claim, ["documents"])
    updated = await ClaimService.update_status(claim, data.status, current_user, data.reason, db)
    await db.refresh(updated, ["documents", "status_history"])
    return updated


@router.put("/{claim_id}/assign", response_model=ClaimDetailResponse)
async def assign_officer(
    claim_id: str,
    data: ClaimAssignRequest,
    current_user: User = Depends(require_officer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Assign a claims officer to a claim."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    updated = await ClaimService.assign_officer(claim, str(data.officer_id), current_user, db)
    await db.refresh(updated, ["documents", "status_history"])
    return updated


@router.put("/{claim_id}/approve", response_model=ClaimDetailResponse)
async def approve_claim(
    claim_id: str,
    data: ClaimApprovalRequest,
    current_user: User = Depends(require_officer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Approve a claim and set the approved payout amount."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    updated = await ClaimService.approve_claim(claim, data, current_user, db)
    await db.refresh(updated, ["documents", "status_history"])
    return updated


@router.put("/{claim_id}/reject", response_model=ClaimDetailResponse)
async def reject_claim(
    claim_id: str,
    data: ClaimRejectionRequest,
    current_user: User = Depends(require_officer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Reject a claim with a mandatory reason."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    updated = await ClaimService.reject_claim(claim, data, current_user, db)
    await db.refresh(updated, ["documents", "status_history"])
    return updated


@router.get("/{claim_id}/history", response_model=list[ClaimStatusHistoryResponse])
async def get_history(
    claim_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get the full status history of a claim."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    await db.refresh(current_user, ["role"])
    if current_user.role.name == RoleEnum.CUSTOMER:
        await ClaimService.assert_customer_owns_claim(claim, str(current_user.id))
    await db.refresh(claim, ["status_history"])
    return claim.status_history
