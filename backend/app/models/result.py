"""
Pydantic models for the `results` collection.

One document = one student's final marks for one course. Grade, grade
point, and pass/fail status are derived at write-time from marks so they
never drift out of sync, and GPA is computed on read by aggregating a
student's results for a given semester.
"""
from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.models.student import Department


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Grade(str, Enum):
    A_PLUS = "A+"
    A = "A"
    B_PLUS = "B+"
    B = "B"
    C = "C"
    D = "D"
    F = "F"


GRADE_SCALE: list[tuple[float, Grade, float]] = [
    # (minimum percentage, grade, grade point)
    (90, Grade.A_PLUS, 10.0),
    (80, Grade.A, 9.0),
    (70, Grade.B_PLUS, 8.0),
    (60, Grade.B, 7.0),
    (50, Grade.C, 6.0),
    (40, Grade.D, 5.0),
    (0, Grade.F, 0.0),
]

PASS_THRESHOLD_PERCENT = 40.0


def calculate_grade(marks_obtained: float, max_marks: float) -> tuple[Grade, float, str]:
    """Returns (grade, grade_point, status) derived from a percentage score."""
    percentage = (marks_obtained / max_marks) * 100 if max_marks > 0 else 0
    for min_pct, grade, grade_point in GRADE_SCALE:
        if percentage >= min_pct:
            status = "pass" if percentage >= PASS_THRESHOLD_PERCENT else "fail"
            return grade, grade_point, status
    return Grade.F, 0.0, "fail"


# --------------------------------------------------------------------------
# Persistence model
# --------------------------------------------------------------------------
class ResultInDB(BaseModel):
    id: str = Field(alias="_id")
    student_id: str
    student_name: str
    roll_number: str
    department: Department
    course_id: str
    course_code: str
    course_name: str
    credits: int
    semester: int
    marks_obtained: float
    max_marks: float
    grade: Grade
    grade_point: float
    status: str  # "pass" | "fail"
    entered_by: str
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


# --------------------------------------------------------------------------
# Request payloads
# --------------------------------------------------------------------------
class ResultCreateRequest(BaseModel):
    student_id: str
    course_id: str
    marks_obtained: float = Field(ge=0)
    max_marks: float = Field(default=100, gt=0)

    @field_validator("marks_obtained")
    @classmethod
    def marks_not_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Marks obtained cannot be negative")
        return v


class ResultUpdateRequest(BaseModel):
    marks_obtained: float = Field(ge=0)
    max_marks: Optional[float] = Field(default=None, gt=0)


# --------------------------------------------------------------------------
# Response payloads
# --------------------------------------------------------------------------
class ResultOut(BaseModel):
    id: str
    student_id: str
    student_name: str
    roll_number: str
    department: Department
    course_id: str
    course_code: str
    course_name: str
    credits: int
    semester: int
    marks_obtained: float
    max_marks: float
    grade: Grade
    grade_point: float
    status: str
    entered_by: str
    created_at: datetime
    updated_at: datetime


class SemesterResultReport(BaseModel):
    student_id: str
    student_name: str
    roll_number: str
    semester: int
    results: list[ResultOut]
    total_credits: int
    sgpa: float  # semester GPA
    overall_status: str  # "pass" if every course passed, else "fail"
