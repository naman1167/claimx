from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.middleware import get_current_user
from app.models import User
from app.schemas import (
    RegisterRequest, LoginRequest, TokenResponse,
    RefreshTokenRequest, AccessTokenResponse, MessageResponse, UserResponse
)
from app.services import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserResponse, status_code=201)
async def register(data: RegisterRequest, db: AsyncSession = Depends(get_db)):
    """Register a new customer account."""
    user = await AuthService.register(data, db)
    return user


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Authenticate and receive JWT tokens."""
    return await AuthService.login(data, db)


@router.post("/refresh", response_model=AccessTokenResponse)
async def refresh_token(data: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    """Exchange a refresh token for a new access token."""
    return await AuthService.refresh(data.refresh_token, db)


@router.post("/logout", response_model=MessageResponse)
async def logout(data: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    """Revoke the refresh token."""
    await AuthService.logout(data.refresh_token, db)
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Get the currently authenticated user's profile."""
    await db.refresh(current_user, ["role"])
    return current_user
