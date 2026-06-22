from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import date, datetime
import uuid


class UserBase(BaseModel):
    email: EmailStr
    first_name: str
    last_name: str
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    address: Optional[str] = None
    national_id: Optional[str] = None


class UserCreate(UserBase):
    password: str
    role_name: Optional[str] = "CUSTOMER"


class UserUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    address: Optional[str] = None
    national_id: Optional[str] = None


class RoleResponse(BaseModel):
    id: uuid.UUID
    name: str

    model_config = {"from_attributes": True}


class UserResponse(BaseModel):
    id: uuid.UUID
    email: str
    first_name: str
    last_name: str
    full_name: str
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    address: Optional[str] = None
    national_id: Optional[str] = None
    is_active: bool
    is_verified: bool
    role: RoleResponse
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class UserListResponse(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: RoleResponse
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class OfficerCreateRequest(BaseModel):
    email: EmailStr
    password: str
    first_name: str
    last_name: str
    phone: Optional[str] = None
