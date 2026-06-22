from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.middleware import require_admin
from app.models import User
from app.services import AdminService

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/stats")
async def platform_stats(
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get platform-wide statistics. Admin only."""
    return await AdminService.get_platform_stats(db)


@router.get("/activity")
async def recent_activity(
    limit: int = Query(20, ge=1, le=100),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Get the most recent claim status changes across the platform. Admin only."""
    return await AdminService.get_recent_activity(db, limit)
