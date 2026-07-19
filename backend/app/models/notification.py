"""
Pydantic models for the `notifications` collection.

A notification targets one of: everyone, a whole department, a whole
semester, or one specific student. Read/unread state is tracked in a
separate `notification_reads` collection (per student, per notification)
rather than on the notification itself, since one broadcast is read by
many different students independently.
"""
from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field, model_validator

from app.models.student import Department


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class NotificationType(str, Enum):
    GENERAL = "general"
    EVENT = "event"
    ASSIGNMENT = "assignment"
    ACADEMIC = "academic"
    FEE = "fee"
    URGENT = "urgent"


class TargetType(str, Enum):
    ALL = "all"
    DEPARTMENT = "department"
    SEMESTER = "semester"
    STUDENT = "student"


# --------------------------------------------------------------------------
# Persistence model
# --------------------------------------------------------------------------
class NotificationInDB(BaseModel):
    id: str = Field(alias="_id")
    title: str
    message: str
    notification_type: NotificationType
    target_type: TargetType
    target_department: Optional[Department] = None
    target_semester: Optional[int] = None
    target_student_id: Optional[str] = None
    target_student_name: Optional[str] = None  # denormalized for display
    created_by: str
    created_by_name: str
    created_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


# --------------------------------------------------------------------------
# Request payloads
# --------------------------------------------------------------------------
class NotificationCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    message: str = Field(min_length=2, max_length=2000)
    notification_type: NotificationType = NotificationType.GENERAL
    target_type: TargetType
    target_department: Optional[Department] = None
    target_semester: Optional[int] = Field(default=None, ge=1, le=12)
    target_student_id: Optional[str] = None

    @model_validator(mode="after")
    def validate_target_fields(self) -> "NotificationCreateRequest":
        if self.target_type == TargetType.DEPARTMENT and not self.target_department:
            raise ValueError("target_department is required when target_type is 'department'")
        if self.target_type == TargetType.SEMESTER and self.target_semester is None:
            raise ValueError("target_semester is required when target_type is 'semester'")
        if self.target_type == TargetType.STUDENT and not self.target_student_id:
            raise ValueError("target_student_id is required when target_type is 'student'")
        return self


# --------------------------------------------------------------------------
# Response payloads
# --------------------------------------------------------------------------
class NotificationOut(BaseModel):
    id: str
    title: str
    message: str
    notification_type: NotificationType
    target_type: TargetType
    target_department: Optional[Department] = None
    target_semester: Optional[int] = None
    target_student_id: Optional[str] = None
    target_student_name: Optional[str] = None
    created_by_name: str
    created_at: datetime


class StudentNotificationOut(NotificationOut):
    is_read: bool
