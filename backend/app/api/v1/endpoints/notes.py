from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.middleware import get_current_user, require_officer_or_admin
from app.models import User, ClaimNote, RoleEnum
from app.schemas import NoteCreateRequest, ClaimNoteResponse
from app.services import ClaimService

router = APIRouter(tags=["Notes"])


@router.post("/claims/{claim_id}/notes", response_model=ClaimNoteResponse, status_code=201)
async def add_note(
    claim_id: str,
    data: NoteCreateRequest,
    current_user: User = Depends(require_officer_or_admin),
    db: AsyncSession = Depends(get_db),
):
    """Add an internal note to a claim. Officer/Admin only."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)

    note = ClaimNote(
        claim_id=claim.id,
        author_id=current_user.id,
        note_type=data.note_type,
        content=data.content,
        is_visible_to_customer=data.is_visible_to_customer,
    )
    db.add(note)
    await db.flush()
    return note


@router.get("/claims/{claim_id}/notes", response_model=list[ClaimNoteResponse])
async def get_notes(
    claim_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get notes for a claim. Customers only see customer-visible notes."""
    claim = await ClaimService.get_claim_by_id(claim_id, db)
    await db.refresh(current_user, ["role"])
    await db.refresh(claim, ["notes"])

    if current_user.role.name == RoleEnum.CUSTOMER:
        await ClaimService.assert_customer_owns_claim(claim, str(current_user.id))
        return [n for n in claim.notes if n.is_visible_to_customer]

    return claim.notes
