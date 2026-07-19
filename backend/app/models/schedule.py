"""
Pydantic models for the `timetable_slots` and `calendar_events`
collections - two lightweight, independent scheduling features.
"""
from datetime import date, datetime, time, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field, model_validator


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DayOfWeek(str, Enum):
    MONDAY = "Monday"
    TUESDAY = "Tuesday"
    WEDNESDAY = "Wednesday"
    THURSDAY = "Thursday"
    FRIDAY = "Friday"
    SATURDAY = "Saturday"
    SUNDAY = "Sunday"


# --------------------------------------------------------------------------
# Timetable
# --------------------------------------------------------------------------
class TimetableSlotInDB(BaseModel):
    id: str = Field(alias="_id")
    course_id: str
    course_code: str
    course_name: str
    faculty_name: Optional[str] = None
    day_of_week: DayOfWeek
    start_time: time
    end_time: time
    room: Optional[str] = None
    created_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


class TimetableSlotCreateRequest(BaseModel):
    course_id: str
    day_of_week: DayOfWeek
    start_time: time
    end_time: time
    room: Optional[str] = Field(default=None, max_length=50)

    @model_validator(mode="after")
    def validate_time_range(self) -> "TimetableSlotCreateRequest":
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be after start_time")
        return self


class TimetableSlotOut(BaseModel):
    id: str
    course_id: str
    course_code: str
    course_name: str
    faculty_name: Optional[str] = None
    day_of_week: DayOfWeek
    start_time: time
    end_time: time
    room: Optional[str] = None


# --------------------------------------------------------------------------
# Academic Calendar
# --------------------------------------------------------------------------
class EventType(str, Enum):
    HOLIDAY = "holiday"
    EXAM = "exam"
    EVENT = "event"
    DEADLINE = "deadline"


class CalendarEventInDB(BaseModel):
    id: str = Field(alias="_id")
    title: str
    description: Optional[str] = None
    event_date: date
    event_type: EventType
    created_by: str
    created_by_name: str
    created_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


class CalendarEventCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    description: Optional[str] = Field(default=None, max_length=1000)
    event_date: date
    event_type: EventType = EventType.EVENT


class CalendarEventOut(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    event_date: date
    event_type: EventType
    created_by_name: str
