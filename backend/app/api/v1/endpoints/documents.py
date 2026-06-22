from fastapi import APIRouter, Depends, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.middleware import get_current_user, require_admin
from app.models import User, ClaimDocument, RoleEnum
from app.schemas import ClaimDocumentResponse, MessageResponse
from app.services import ClaimService, file_service

router = APIRouter(tags=["Documents"])


@router.post("/claims/{claim_id}/documents", response_model=ClaimDocumentResponse, status_code=201)
async def upload_document(
    claim_id: str,
    file: UploadFile = File(...),
    document_type: str = Form(default="SUPPORTING"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload a document to a claim. Customer uploads to their own claim; Officers can upload to any."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    await db.refresh(current_user, ["role"])
    if current_user.role.name == RoleEnum.CUSTOMER:
        await ClaimService.assert_customer_owns_claim(claim, str(current_user.id))

    doc = await file_service.save_document(file, claim_id, str(current_user.id), document_type, db)
    return doc


@router.get("/claims/{claim_id}/documents", response_model=list[ClaimDocumentResponse])
async def list_documents(
    claim_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all documents for a claim."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    await db.refresh(current_user, ["role"])
    if current_user.role.name == RoleEnum.CUSTOMER:
        await ClaimService.assert_customer_owns_claim(claim, str(current_user.id))
    await db.refresh(claim, ["documents"])
    return claim.documents


@router.get("/documents/{doc_id}/download")
async def download_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Download a document by ID."""
    result = await db.execute(select(ClaimDocument).where(ClaimDocument.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    await db.refresh(current_user, ["role"])
    if current_user.role.name == RoleEnum.CUSTOMER:
        claim = await ClaimService.get_claim_by_id(str(doc.claim_id), db)
        await ClaimService.assert_customer_owns_claim(claim, str(current_user.id))

    file_path = await file_service.get_file_path(doc, str(current_user.id))
    return FileResponse(
        path=file_path,
        filename=doc.original_name,
        media_type=doc.mime_type,
    )


@router.delete("/documents/{doc_id}", response_model=MessageResponse)
async def delete_document(
    doc_id: str,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Delete a document. Admin only."""
    result = await db.execute(select(ClaimDocument).where(ClaimDocument.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    await db.delete(doc)
    return {"message": "Document deleted"}
