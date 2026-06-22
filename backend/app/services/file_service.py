import os
import uuid
import aiofiles
from fastapi import UploadFile, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ClaimDocument
from app.config import settings
from app.utils import get_logger

logger = get_logger(__name__)

MAX_FILE_SIZE_BYTES = settings.MAX_FILE_SIZE_MB * 1024 * 1024


class FileService:

    @staticmethod
    def _validate_extension(filename: str) -> str:
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if ext not in settings.ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"File type .{ext} not allowed. Allowed: {settings.ALLOWED_EXTENSIONS}",
            )
        return ext

    @staticmethod
    def _validate_mime(content_type: str) -> None:
        if content_type not in settings.ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"MIME type {content_type} not allowed",
            )

    @staticmethod
    async def save_document(
        file: UploadFile,
        claim_id: str,
        uploader_id: str,
        document_type: str,
        db: AsyncSession,
    ) -> ClaimDocument:
        FileService._validate_extension(file.filename or "")
        FileService._validate_mime(file.content_type or "")

        contents = await file.read()
        if len(contents) > MAX_FILE_SIZE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum size of {settings.MAX_FILE_SIZE_MB}MB",
            )

        # Prevent path traversal — store under claim-specific subdir
        claim_dir = os.path.join(settings.UPLOAD_DIR, "documents", str(claim_id))
        os.makedirs(claim_dir, exist_ok=True)

        ext = (file.filename or "file").rsplit(".", 1)[-1].lower()
        stored_name = f"{uuid.uuid4()}.{ext}"
        file_path = os.path.join(claim_dir, stored_name)

        async with aiofiles.open(file_path, "wb") as f:
            await f.write(contents)

        logger.info(f"Saved document {stored_name} for claim {claim_id}")

        doc = ClaimDocument(
            claim_id=claim_id,
            uploaded_by=uploader_id,
            file_name=stored_name,
            original_name=file.filename or stored_name,
            file_path=file_path,
            file_size=len(contents),
            mime_type=file.content_type or "application/octet-stream",
            document_type=document_type,
        )
        db.add(doc)
        await db.flush()
        return doc

    @staticmethod
    async def get_file_path(document: ClaimDocument, requesting_user_id: str) -> str:
        if not os.path.exists(document.file_path):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found on disk")
        return document.file_path


file_service = FileService()
