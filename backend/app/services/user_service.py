from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from fastapi import HTTPException, status
from typing import List, Optional

from app.models import User, Role, RoleEnum
from app.schemas import OfficerCreateRequest, UserUpdate
from app.utils import hash_password, get_logger

logger = get_logger(__name__)


class UserService:

    @staticmethod
    async def get_user_by_id(user_id: str, db: AsyncSession) -> User:
        result = await db.execute(
            select(User).where(User.id == user_id, User.deleted_at.is_(None))
        )
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        return user

    @staticmethod
    async def list_users(
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
        role_name: Optional[str] = None,
    ) -> tuple[List[User], int]:
        base = select(User).where(User.deleted_at.is_(None))
        if role_name:
            base = base.join(Role).where(Role.name == role_name)
        count_result = await db.execute(select(func.count()).select_from(base.subquery()))
        total = count_result.scalar() or 0
        result = await db.execute(
            base.order_by(User.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return result.scalars().all(), total

    @staticmethod
    async def create_officer(data: OfficerCreateRequest, db: AsyncSession) -> User:
        existing = await db.execute(select(User).where(User.email == data.email))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

        role_result = await db.execute(select(Role).where(Role.name == RoleEnum.CLAIMS_OFFICER))
        role = role_result.scalar_one_or_none()
        if not role:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Officer role not configured")

        user = User(
            email=data.email,
            password_hash=hash_password(data.password),
            first_name=data.first_name,
            last_name=data.last_name,
            phone=data.phone,
            role_id=role.id,
            is_verified=True,
        )
        db.add(user)
        await db.flush()
        await db.refresh(user, ["role"])
        logger.info(f"Created officer account: {user.email}")
        return user

    @staticmethod
    async def update_user(user: User, data: UserUpdate, db: AsyncSession) -> User:
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(user, field, value)
        return user

    @staticmethod
    async def deactivate_user(user: User, db: AsyncSession) -> User:
        user.is_active = False
        logger.info(f"Deactivated user: {user.email}")
        return user
