"""
Pydantic models for the `courses` collection.

A Course ties Students and Faculty together: it can have one assigned
Faculty member (`faculty_id`) and a list of enrolled Students
(`enrolled_student_ids`), with a capacity limit enforced by the service layer.
"""
from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field

from app.models.student import Department  # reuse the same department enum


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CourseStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    COMPLETED = "completed"


# --------------------------------------------------------------------------
# Persistence model
# --------------------------------------------------------------------------
class CourseInDB(BaseModel):
    id: str = Field(alias="_id")
    course_code: str
    course_name: str
    department: Department
    semester: int
    credits: int
    description: Optional[str] = None
    faculty_id: Optional[str] = None
    faculty_name: Optional[str] = None
    capacity: int = 60
    enrolled_student_ids: list[str] = Field(default_factory=list)
    status: CourseStatus = CourseStatus.ACTIVE
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


# --------------------------------------------------------------------------
# Request payloads
# --------------------------------------------------------------------------
class CourseCreateRequest(BaseModel):
    course_code: str = Field(min_length=1, max_length=30)
    course_name: str = Field(min_length=2, max_length=150)
    department: Department
    semester: int = Field(ge=1, le=12)
    credits: int = Field(ge=1, le=10)
    description: Optional[str] = Field(default=None, max_length=1000)
    capacity: int = Field(default=60, ge=1, le=500)


class CourseUpdateRequest(BaseModel):
    course_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    department: Optional[Department] = None
    semester: Optional[int] = Field(default=None, ge=1, le=12)
    credits: Optional[int] = Field(default=None, ge=1, le=10)
    description: Optional[str] = Field(default=None, max_length=1000)
    capacity: Optional[int] = Field(default=None, ge=1, le=500)
    status: Optional[CourseStatus] = None


class AssignFacultyRequest(BaseModel):
    faculty_id: Optional[str] = None  # null unassigns


class EnrollStudentsRequest(BaseModel):
    student_ids: list[str] = Field(default_factory=list)


# --------------------------------------------------------------------------
# Response payload
# --------------------------------------------------------------------------
class CourseOut(BaseModel):
    id: str
    course_code: str
    course_name: str
    department: Department
    semester: int
    credits: int
    description: Optional[str] = None
    faculty_id: Optional[str] = None
    faculty_name: Optional[str] = None
    capacity: int
    enrolled_count: int
    available_seats: int
    enrolled_student_ids: list[str]
    status: CourseStatus
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_db(cls, course: CourseInDB) -> "CourseOut":
        data = course.model_dump()
        enrolled_count = len(course.enrolled_student_ids)
        return cls(
            **data,
            enrolled_count=enrolled_count,
            available_seats=max(0, course.capacity - enrolled_count),
        )
