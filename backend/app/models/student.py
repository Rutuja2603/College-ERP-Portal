"""
Pydantic models for the `students` collection.

A Student document represents academic/profile data and is linked 1:1 to a
`users` document (role=student) via `user_id`, which handles login/auth.
"""
from datetime import date, datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Department(str, Enum):
    CSE = "Computer Science"
    IT = "Information Technology"
    ECE = "Electronics & Communication"
    MECH = "Mechanical Engineering"
    CIVIL = "Civil Engineering"
    EEE = "Electrical Engineering"
    BBA = "Business Administration"


class Gender(str, Enum):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"


class StudentStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    GRADUATED = "graduated"


# --------------------------------------------------------------------------
# Persistence model
# --------------------------------------------------------------------------
class StudentInDB(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    full_name: str
    email: EmailStr
    roll_number: str
    department: Department
    semester: int
    phone: Optional[str] = None
    address: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    guardian_name: Optional[str] = None
    guardian_phone: Optional[str] = None
    admission_date: date
    photo_url: Optional[str] = None
    status: StudentStatus = StudentStatus.ACTIVE
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


# --------------------------------------------------------------------------
# Request payloads
# --------------------------------------------------------------------------
class StudentCreateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    roll_number: str = Field(min_length=1, max_length=30)
    department: Department
    semester: int = Field(ge=1, le=12)
    phone: Optional[str] = Field(default=None, max_length=20)
    address: Optional[str] = Field(default=None, max_length=300)
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    guardian_name: Optional[str] = Field(default=None, max_length=100)
    guardian_phone: Optional[str] = Field(default=None, max_length=20)
    admission_date: date


class StudentUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    roll_number: Optional[str] = Field(default=None, min_length=1, max_length=30)
    department: Optional[Department] = None
    semester: Optional[int] = Field(default=None, ge=1, le=12)
    phone: Optional[str] = Field(default=None, max_length=20)
    address: Optional[str] = Field(default=None, max_length=300)
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    guardian_name: Optional[str] = Field(default=None, max_length=100)
    guardian_phone: Optional[str] = Field(default=None, max_length=20)
    status: Optional[StudentStatus] = None


# --------------------------------------------------------------------------
# Response payloads
# --------------------------------------------------------------------------
class StudentOut(BaseModel):
    id: str
    user_id: str
    full_name: str
    email: EmailStr
    roll_number: str
    department: Department
    semester: int
    phone: Optional[str] = None
    address: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    guardian_name: Optional[str] = None
    guardian_phone: Optional[str] = None
    admission_date: date
    photo_url: Optional[str] = None
    status: StudentStatus
    created_at: datetime
    updated_at: datetime


class StudentCreateResponse(BaseModel):
    student: StudentOut
    dev_temp_password: Optional[str] = None
    dev_verification_url: Optional[str] = None
