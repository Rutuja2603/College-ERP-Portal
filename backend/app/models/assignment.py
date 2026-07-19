"""
Pydantic models for the `assignments` and `assignment_submissions`
collections.
"""
from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SubmissionStatus(str, Enum):
    SUBMITTED = "submitted"
    LATE = "late"
    GRADED = "graded"


# --------------------------------------------------------------------------
# Assignment persistence model
# --------------------------------------------------------------------------
class AssignmentInDB(BaseModel):
    id: str = Field(alias="_id")
    title: str
    description: Optional[str] = None
    course_id: str
    course_code: str
    course_name: str
    due_date: datetime
    max_marks: float = 100
    created_by: str
    created_by_name: str
    created_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


class AssignmentCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    description: Optional[str] = Field(default=None, max_length=2000)
    course_id: str
    due_date: datetime
    max_marks: float = Field(default=100, gt=0)


class AssignmentOut(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    course_id: str
    course_code: str
    course_name: str
    due_date: datetime
    max_marks: float
    created_by_name: str
    created_at: datetime


class StudentAssignmentOut(AssignmentOut):
    """Assignment as seen by a student - includes their own submission state."""
    submission_id: Optional[str] = None
    submission_status: Optional[SubmissionStatus] = None
    marks_obtained: Optional[float] = None


# --------------------------------------------------------------------------
# Submission persistence model
# --------------------------------------------------------------------------
class SubmissionInDB(BaseModel):
    id: str = Field(alias="_id")
    assignment_id: str
    student_id: str
    student_name: str
    roll_number: str
    file_url: str
    original_filename: str
    status: SubmissionStatus
    marks_obtained: Optional[float] = None
    feedback: Optional[str] = None
    submitted_at: datetime = Field(default_factory=utcnow)
    graded_at: Optional[datetime] = None

    model_config = {"populate_by_name": True}


class SubmissionOut(BaseModel):
    id: str
    assignment_id: str
    student_id: str
    student_name: str
    roll_number: str
    file_url: str
    original_filename: str
    status: SubmissionStatus
    marks_obtained: Optional[float] = None
    feedback: Optional[str] = None
    submitted_at: datetime
    graded_at: Optional[datetime] = None


class GradeSubmissionRequest(BaseModel):
    marks_obtained: float = Field(ge=0)
    feedback: Optional[str] = Field(default=None, max_length=1000)
