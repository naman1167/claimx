from pydantic import BaseModel, field_validator
from typing import Optional


class NoteCreateRequest(BaseModel):
    content: str
    note_type: str = "INTERNAL"
    is_visible_to_customer: bool = False

    @field_validator("content")
    @classmethod
    def validate_content(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("Note content cannot be empty")
        return v

    @field_validator("note_type")
    @classmethod
    def validate_note_type(cls, v):
        valid = ["INTERNAL", "CUSTOMER_VISIBLE", "SYSTEM"]
        if v not in valid:
            raise ValueError(f"note_type must be one of {valid}")
        return v
