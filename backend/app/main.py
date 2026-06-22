from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from contextlib import asynccontextmanager

from app.config import settings
from app.database import create_tables
from app.api.v1.router import api_router
from app.utils import get_logger

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION} [{settings.ENVIRONMENT}]")
    await create_tables()
    await bootstrap_roles_and_admin()
    logger.info("Startup complete")
    yield
    logger.info("Shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="ClaimX – Digital Insurance Claims Automation Platform API",
    docs_url="/docs" if settings.DEBUG or settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.DEBUG or settings.ENVIRONMENT != "production" else None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Prometheus Metrics ────────────────────────────────────────────────────────
from prometheus_fastapi_instrumentator import Instrumentator
Instrumentator().instrument(app).expose(app, endpoint="/metrics")

app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "version": settings.APP_VERSION}


@app.get("/health/ready", tags=["Health"])
async def readiness():
    from app.database import engine
    try:
        async with engine.connect() as conn:
            await conn.execute(__import__("sqlalchemy").text("SELECT 1"))
        return {"status": "ready"}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=503, detail=f"Database not ready: {e}")


async def bootstrap_roles_and_admin():
    """Ensure seed roles and admin account exist on every startup."""
    from app.database import AsyncSessionLocal
    from app.models import Role, User, RoleEnum
    from app.utils import hash_password
    from sqlalchemy import select

    async with AsyncSessionLocal() as db:
        # Create roles
        roles = [
            (RoleEnum.CUSTOMER, "Insurance policy holder who submits claims"),
            (RoleEnum.CLAIMS_OFFICER, "Staff member who reviews and processes claims"),
            (RoleEnum.ADMIN, "Platform administrator with full system access"),
        ]
        for role_name, description in roles:
            result = await db.execute(select(Role).where(Role.name == role_name))
            if not result.scalar_one_or_none():
                db.add(Role(name=role_name, description=description))
                logger.info(f"Created role: {role_name}")
        await db.commit()

        # Create admin user
        result = await db.execute(select(User).where(User.email == settings.ADMIN_EMAIL))
        if not result.scalar_one_or_none():
            role_result = await db.execute(select(Role).where(Role.name == RoleEnum.ADMIN))
            admin_role = role_result.scalar_one_or_none()
            if admin_role:
                admin = User(
                    email=settings.ADMIN_EMAIL,
                    password_hash=hash_password(settings.ADMIN_PASSWORD),
                    first_name=settings.ADMIN_FIRST_NAME,
                    last_name=settings.ADMIN_LAST_NAME,
                    role_id=admin_role.id,
                    is_active=True,
                    is_verified=True,
                )
                db.add(admin)
                await db.commit()
                logger.info(f"Bootstrap admin created: {settings.ADMIN_EMAIL}")
