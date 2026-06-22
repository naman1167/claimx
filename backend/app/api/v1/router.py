from fastapi import APIRouter
from app.api.v1.endpoints import auth, users, claims, documents, notes, admin

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(claims.router)
api_router.include_router(documents.router)
api_router.include_router(notes.router)
api_router.include_router(admin.router)
