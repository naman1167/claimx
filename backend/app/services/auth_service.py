from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status
from datetime import datetime, timezone

from app.models import User, Role, RoleEnum, RefreshToken
from app.schemas import RegisterRequest, LoginRequest, TokenResponse, AccessTokenResponse
from app.utils import (
    hash_password, verify_password, create_access_token,
    create_refresh_token, hash_token, get_token_expiry
)
from app.config import settings


class AuthService:

    @staticmethod
    async def register(data: RegisterRequest, db: AsyncSession) -> User:
        result = await db.execute(select(User).where(User.email == data.email))
        if result.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

        role_name = data.role if data.role else RoleEnum.CUSTOMER
        role_result = await db.execute(select(Role).where(Role.name == role_name))
        role = role_result.scalar_one_or_none()
        if not role:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Requested role not configured")

        user = User(
            email=data.email,
            password_hash=hash_password(data.password),
            first_name=data.first_name,
            last_name=data.last_name,
            phone=data.phone,
            role_id=role.id,
        )
        db.add(user)
        await db.flush()
        await db.refresh(user, ["role"])
        return user

    @staticmethod
    async def login(data: LoginRequest, db: AsyncSession) -> TokenResponse:
        result = await db.execute(
            select(User).where(User.email == data.email, User.deleted_at.is_(None))
        )
        user = result.scalar_one_or_none()

        if not user or not verify_password(data.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials",
            )
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated")

        await db.refresh(user, ["role"])

        access_token = create_access_token({
            "sub": str(user.id),
            "email": user.email,
            "role": user.role.name,
        })
        raw_refresh, refresh_hash = create_refresh_token()

        token_record = RefreshToken(
            user_id=user.id,
            token_hash=refresh_hash,
            expires_at=get_token_expiry(),
        )
        db.add(token_record)

        return TokenResponse(
            access_token=access_token,
            refresh_token=raw_refresh,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )

    @staticmethod
    async def refresh(raw_token: str, db: AsyncSession) -> AccessTokenResponse:
        token_hash = hash_token(raw_token)
        result = await db.execute(
            select(RefreshToken).where(
                RefreshToken.token_hash == token_hash,
                RefreshToken.is_revoked == False,
                RefreshToken.expires_at > datetime.now(timezone.utc),
            )
        )
        token_record = result.scalar_one_or_none()
        if not token_record:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")

        user_result = await db.execute(select(User).where(User.id == token_record.user_id))
        user = user_result.scalar_one_or_none()
        if not user or not user.is_active:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User unavailable")

        await db.refresh(user, ["role"])

        access_token = create_access_token({
            "sub": str(user.id),
            "email": user.email,
            "role": user.role.name,
        })
        return AccessTokenResponse(
            access_token=access_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )

    @staticmethod
    async def logout(raw_token: str, db: AsyncSession) -> None:
        token_hash = hash_token(raw_token)
        result = await db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        )
        token_record = result.scalar_one_or_none()
        if token_record:
            token_record.is_revoked = True
