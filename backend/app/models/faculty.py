"""
Pydantic models for the `faculty` collection.

Unlike Students, Faculty members do not get a login `User` account - the
app only supports Admin and Student roles (per spec), so a Faculty record
is a pure management/reference entity that admins maintain.
"""
from datetime import date, datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, EmailStr, Field

from app.models.student import Department, Gender  # reuse the same enums


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Designation(str, Enum):
    HOD = "Head of Department"
    PROFESSOR = "Professor"
    ASSOCIATE_PROFESSOR = "Associate Professor"
    ASSISTANT_PROFESSOR = "Assistant Professor"
    LECTURER = "Lecturer"


class FacultyStatus(str, Enum):
    ACTIVE = "active"
    ON_LEAVE = "on_leave"
    RESIGNED = "resigned"


# --------------------------------------------------------------------------
# Persistence model
# --------------------------------------------------------------------------
class FacultyInDB(BaseModel):
    id: str = Field(alias="_id")
    full_name: str
    email: EmailStr
    employee_id: str
    department: Department
    designation: Designation
    qualification: Optional[str] = None
    experience_years: Optional[int] = None
    subjects: list[str] = Field(default_factory=list)
    courses: list[str] = Field(default_factory=list)
    phone: Optional[str] = None
    address: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    joining_date: date
    photo_url: Optional[str] = None
    status: FacultyStatus = FacultyStatus.ACTIVE
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


# --------------------------------------------------------------------------
# Request payloads
# --------------------------------------------------------------------------
class FacultyCreateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    employee_id: str = Field(min_length=1, max_length=30)
    department: Department
    designation: Designation
    qualification: Optional[str] = Field(default=None, max_length=150)
    experience_years: Optional[int] = Field(default=None, ge=0, le=60)
    subjects: list[str] = Field(default_factory=list)
    courses: list[str] = Field(default_factory=list)
    phone: Optional[str] = Field(default=None, max_length=20)
    address: Optional[str] = Field(default=None, max_length=300)
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    joining_date: date


class FacultyUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    employee_id: Optional[str] = Field(default=None, min_length=1, max_length=30)
    department: Optional[Department] = None
    designation: Optional[Designation] = None
    qualification: Optional[str] = Field(default=None, max_length=150)
    experience_years: Optional[int] = Field(default=None, ge=0, le=60)
    subjects: Optional[list[str]] = None
    courses: Optional[list[str]] = None
    phone: Optional[str] = Field(default=None, max_length=20)
    address: Optional[str] = Field(default=None, max_length=300)
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    status: Optional[FacultyStatus] = None


class AssignSubjectsRequest(BaseModel):
    subjects: list[str] = Field(default_factory=list)


class AssignCoursesRequest(BaseModel):
    courses: list[str] = Field(default_factory=list)


# --------------------------------------------------------------------------
# Response payload
# --------------------------------------------------------------------------
class FacultyOut(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    employee_id: str
    department: Department
    designation: Designation
    qualification: Optional[str] = None
    experience_years: Optional[int] = None
    subjects: list[str]
    courses: list[str]
    phone: Optional[str] = None
    address: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    joining_date: date
    photo_url: Optional[str] = None
    status: FacultyStatus
    created_at: datetime
    updated_at: datetime
