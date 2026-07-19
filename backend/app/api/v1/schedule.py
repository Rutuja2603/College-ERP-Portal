"""
Admin-only Timetable and Academic Calendar API routes. Both are simple
CRUD-only features (no complex business logic), so the route handlers
talk to the repository directly rather than through a service layer.
"""
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.core.exceptions import NotFoundError
from app.models.common import MessageResponse
from app.models.schedule import (
    CalendarEventCreateRequest,
    CalendarEventOut,
    TimetableSlotCreateRequest,
    TimetableSlotOut,
)
from app.models.user import UserInDB
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.course_repository import CourseRepository
from app.repositories.schedule_repository import CalendarEventRepository, TimetableRepository
from app.repositories.user_repository import UserRepository

router = APIRouter(tags=["Admin - Schedule"])


# --------------------------------------------------------------------------
# Timetable
# --------------------------------------------------------------------------
@router.post("/admin/timetable", response_model=TimetableSlotOut, summary="Add a timetable slot")
async def create_timetable_slot(
    payload: TimetableSlotCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    courses_repo = CourseRepository(db)
    course = await courses_repo.get_by_id(payload.course_id)
    if not course:
        raise NotFoundError("Course not found")

    repo = TimetableRepository(db)
    slot = await repo.create(
        {
            "course_id": course.id,
            "course_code": course.course_code,
            "course_name": course.course_name,
            "faculty_name": course.faculty_name,
            "day_of_week": payload.day_of_week.value,
            "start_time": payload.start_time,
            "end_time": payload.end_time,
            "room": payload.room,
        }
    )
    await AuditLogRepository(db).record(
        action="create",
        entity_type="timetable",
        entity_id=slot.id,
        performed_by=current_user.id,
        details={"course_code": course.course_code, "day": payload.day_of_week.value},
    )
    return TimetableSlotOut(**slot.model_dump())


@router.get("/admin/timetable", response_model=list[TimetableSlotOut], summary="List all timetable slots")
async def list_timetable_slots(
    course_id: Optional[str] = None,
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    repo = TimetableRepository(db)
    slots = await repo.list_all(course_id)
    return [TimetableSlotOut(**s.model_dump()) for s in slots]


@router.delete("/admin/timetable/{slot_id}", response_model=MessageResponse, summary="Delete a timetable slot")
async def delete_timetable_slot(
    slot_id: str,
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    repo = TimetableRepository(db)
    slot = await repo.get_by_id(slot_id)
    if not slot:
        raise NotFoundError("Timetable slot not found")
    await repo.delete(slot_id)
    await AuditLogRepository(db).record(
        action="delete", entity_type="timetable", entity_id=slot_id, performed_by=current_user.id,
        details={"course_code": slot.course_code},
    )
    return MessageResponse(message="Timetable slot deleted")


# --------------------------------------------------------------------------
# Academic Calendar
# --------------------------------------------------------------------------
@router.post("/admin/calendar-events", response_model=CalendarEventOut, summary="Add an academic calendar event")
async def create_calendar_event(
    payload: CalendarEventCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    users_repo = UserRepository(db)
    actor = await users_repo.get_by_id(current_user.id)
    repo = CalendarEventRepository(db)
    event = await repo.create(
        {
            "title": payload.title,
            "description": payload.description,
            "event_date": payload.event_date,
            "event_type": payload.event_type.value,
            "created_by": current_user.id,
            "created_by_name": actor.full_name if actor else "Admin",
        }
    )
    await AuditLogRepository(db).record(
        action="create", entity_type="calendar_event", entity_id=event.id, performed_by=current_user.id,
        details={"title": event.title},
    )
    return CalendarEventOut(**event.model_dump())


@router.get(
    "/admin/calendar-events",
    response_model=list[CalendarEventOut],
    summary="List academic calendar events (upcoming by default)",
)
async def list_calendar_events(
    from_date: Optional[date] = None,
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    repo = CalendarEventRepository(db)
    events = await repo.list_upcoming(from_date)
    return [CalendarEventOut(**e.model_dump()) for e in events]


@router.delete("/admin/calendar-events/{event_id}", response_model=MessageResponse, summary="Delete a calendar event")
async def delete_calendar_event(
    event_id: str,
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    repo = CalendarEventRepository(db)
    event = await repo.get_by_id(event_id)
    if not event:
        raise NotFoundError("Calendar event not found")
    await repo.delete(event_id)
    await AuditLogRepository(db).record(
        action="delete", entity_type="calendar_event", entity_id=event_id, performed_by=current_user.id,
        details={"title": event.title},
    )
    return MessageResponse(message="Calendar event deleted")
