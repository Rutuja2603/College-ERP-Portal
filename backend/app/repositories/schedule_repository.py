"""
Data-access layer for `timetable_slots` and `calendar_events`.
"""
from datetime import date, datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.schedule import CalendarEventInDB, TimetableSlotInDB

DAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _serialize_time_fields(data: dict[str, Any]) -> dict[str, Any]:
    result = dict(data)
    for key in ("start_time", "end_time"):
        if key in result and hasattr(result[key], "isoformat"):
            result[key] = result[key].isoformat()
    if "event_date" in result and hasattr(result["event_date"], "isoformat"):
        result["event_date"] = result["event_date"].isoformat()
    return result


def _doc_to_slot(doc: dict[str, Any]) -> TimetableSlotInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return TimetableSlotInDB(**doc)


def _doc_to_event(doc: dict[str, Any]) -> CalendarEventInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return CalendarEventInDB(**doc)


class TimetableRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.timetable_slots

    async def create(self, data: dict[str, Any]) -> TimetableSlotInDB:
        payload = _serialize_time_fields(data)
        payload["created_at"] = datetime.now(timezone.utc)
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_slot(created)

    async def get_by_id(self, slot_id: str) -> Optional[TimetableSlotInDB]:
        try:
            oid = ObjectId(slot_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_slot(doc) if doc else None

    async def delete(self, slot_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(slot_id)})
        return result.deleted_count > 0

    async def list_all(self, course_id: Optional[str] = None) -> list[TimetableSlotInDB]:
        query: dict[str, Any] = {}
        if course_id:
            query["course_id"] = course_id
        docs = await self.collection.find(query).to_list(length=None)
        slots = [_doc_to_slot(doc) for doc in docs]
        slots.sort(key=lambda s: (DAY_ORDER.index(s.day_of_week.value), str(s.start_time)))
        return slots

    async def list_for_courses(self, course_ids: list[str]) -> list[TimetableSlotInDB]:
        docs = await self.collection.find({"course_id": {"$in": course_ids}}).to_list(length=None)
        slots = [_doc_to_slot(doc) for doc in docs]
        slots.sort(key=lambda s: (DAY_ORDER.index(s.day_of_week.value), str(s.start_time)))
        return slots


class CalendarEventRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.calendar_events

    async def create(self, data: dict[str, Any]) -> CalendarEventInDB:
        payload = _serialize_time_fields(data)
        payload["created_at"] = datetime.now(timezone.utc)
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_event(created)

    async def get_by_id(self, event_id: str) -> Optional[CalendarEventInDB]:
        try:
            oid = ObjectId(event_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_event(doc) if doc else None

    async def delete(self, event_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(event_id)})
        return result.deleted_count > 0

    async def list_upcoming(self, from_date: Optional[date] = None) -> list[CalendarEventInDB]:
        query: dict[str, Any] = {}
        if from_date:
            query["event_date"] = {"$gte": from_date.isoformat()}
        docs = await self.collection.find(query).sort("event_date", 1).to_list(length=None)
        return [_doc_to_event(doc) for doc in docs]
