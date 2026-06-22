from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from math import ceil

from app.database import get_db
from app.middleware import get_current_user, require_admin
from app.models import User
from app.schemas import (
    UserResponse, UserListResponse, UserUpdate, OfficerCreateRequest,
    MessageResponse, PaginatedResponse
)
from app.services import UserService

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=PaginatedResponse[UserListResponse])
async def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all users. Admin only."""
    users, total = await UserService.list_users(db, page, page_size)
    for u in users:
        await db.refresh(u, ["role"])
    return PaginatedResponse(
        items=users,
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size),
    )


@router.get("/officers", response_model=PaginatedResponse[UserListResponse])
async def list_officers(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """List all claims officers. Admin only."""
    users, total = await UserService.list_users(db, page, page_size, role_name="CLAIMS_OFFICER")
    for u in users:
        await db.refresh(u, ["role"])
    return PaginatedResponse(
        items=users,
        total=total,
        page=page,
        page_size=page_size,
        pages=ceil(total / page_size),
    )


@router.post("/officers", response_model=UserResponse, status_code=201)
async def create_officer(
    data: OfficerCreateRequest,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Create a new claims officer account. Admin only."""
    return await UserService.create_officer(data, db)


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get user by ID. Admins see anyone; users see themselves."""
    await db.refresh(current_user, ["role"])
    if current_user.role.name != "ADMIN" and str(current_user.id) != user_id:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    user = await UserService.get_user_by_id(user_id, db)
    await db.refresh(user, ["role"])
    return user


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: str,
    data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update user profile. Admins or the user themselves."""
    await db.refresh(current_user, ["role"])
    if current_user.role.name != "ADMIN" and str(current_user.id) != user_id:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    user = await UserService.get_user_by_id(user_id, db)
    updated = await UserService.update_user(user, data, db)
    await db.refresh(updated, ["role"])
    return updated


@router.delete("/{user_id}", response_model=MessageResponse)
async def deactivate_user(
    user_id: str,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Deactivate a user account. Admin only."""
    user = await UserService.get_user_by_id(user_id, db)
    await UserService.deactivate_user(user, db)
    return {"message": "User deactivated"}
