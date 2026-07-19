"""
Pydantic models for the `attendance` collection.

One document = one student's attendance for one course on one date.
Course/student details (name, roll number, department) are denormalized
onto each record at mark-time - this keeps filtering and exports simple
and fast (no joins needed), at the cost of needing a re-mark if a
student's name changes, which is an acceptable tradeoff for this data.
"""
from datetime import date, datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field

from app.models.student import Department


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AttendanceStatus(str, Enum):
    PRESENT = "present"
    ABSENT = "absent"
    LATE = "late"
    EXCUSED = "excused"


# --------------------------------------------------------------------------
# Persistence model
# --------------------------------------------------------------------------
class AttendanceInDB(BaseModel):
    id: str = Field(alias="_id")
    course_id: str
    course_code: str
    course_name: str
    student_id: str
    student_name: str
    roll_number: str
    department: Department
    date: date
    status: AttendanceStatus
    marked_by: str
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


# --------------------------------------------------------------------------
# Request payloads
# --------------------------------------------------------------------------
class AttendanceRecordInput(BaseModel):
    student_id: str
    status: AttendanceStatus


class MarkAttendanceRequest(BaseModel):
    course_id: str
    date: date
    records: list[AttendanceRecordInput] = Field(min_length=1)


class UpdateAttendanceRequest(BaseModel):
    status: AttendanceStatus


# --------------------------------------------------------------------------
# Response payloads
# --------------------------------------------------------------------------
class AttendanceOut(BaseModel):
    id: str
    course_id: str
    course_code: str
    course_name: str
    student_id: str
    student_name: str
    roll_number: str
    department: Department
    date: date
    status: AttendanceStatus
    marked_by: str
    created_at: datetime
    updated_at: datetime


class StudentAttendanceSummary(BaseModel):
    student_id: str
    student_name: str
    roll_number: str
    total_days: int
    present_days: int
    absent_days: int
    late_days: int
    excused_days: int
    attendance_percentage: float


class MonthlyAttendanceReport(BaseModel):
    course_id: str
    course_name: str
    year: int
    month: int
    students: list[StudentAttendanceSummary]
