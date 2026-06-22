from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid

from app.database.base import Base


class NoteType:
    INTERNAL = "INTERNAL"
    CUSTOMER_VISIBLE = "CUSTOMER_VISIBLE"
    SYSTEM = "SYSTEM"


class ClaimNote(Base):
    __tablename__ = "claim_notes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    claim_id = Column(UUID(as_uuid=True), ForeignKey("claims.id"), nullable=False, index=True)
    author_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    note_type = Column(String(50), nullable=False, default=NoteType.INTERNAL)
    content = Column(Text, nullable=False)
    is_visible_to_customer = Column(Boolean, default=False, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    claim = relationship("Claim", back_populates="notes")
    author = relationship("User", back_populates="claim_notes")

    def __repr__(self):
        return f"<ClaimNote claim={self.claim_id} type={self.note_type}>"
