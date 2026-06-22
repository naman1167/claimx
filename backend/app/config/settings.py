from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import List
import os


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "ClaimX API"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # Security
    SECRET_KEY: str = "changeme-use-a-256-bit-random-secret-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://claimx_user:claimx_pass@postgres:5432/claimx_db"
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20
    DATABASE_POOL_TIMEOUT: int = 30

    # CORS
    ALLOWED_ORIGINS: List[str] = ["http://localhost:3000", "http://frontend:3000"]

    # File Upload
    UPLOAD_DIR: str = "/app/uploads"
    MAX_FILE_SIZE_MB: int = 10
    ALLOWED_EXTENSIONS: List[str] = ["pdf", "png", "jpg", "jpeg"]
    ALLOWED_MIME_TYPES: List[str] = [
        "application/pdf",
        "image/png",
        "image/jpeg",
    ]

    # Fraud Detection Thresholds
    FRAUD_HIGH_AMOUNT_THRESHOLD: float = 50000.0
    FRAUD_VERY_HIGH_AMOUNT_THRESHOLD: float = 100000.0
    FRAUD_RECENT_ACCOUNT_DAYS: int = 30
    FRAUD_MULTIPLE_CLAIMS_WINDOW_DAYS: int = 30
    FRAUD_MULTIPLE_CLAIMS_COUNT: int = 2

    # Pagination
    DEFAULT_PAGE_SIZE: int = 20
    MAX_PAGE_SIZE: int = 100

    # Admin bootstrap (created on first run if not exists)
    ADMIN_EMAIL: str = "admin@claimx.com"
    ADMIN_PASSWORD: str = "Admin@ClaimX2024!"
    ADMIN_FIRST_NAME: str = "System"
    ADMIN_LAST_NAME: str = "Admin"

    class Config:
        env_file = ".env"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
