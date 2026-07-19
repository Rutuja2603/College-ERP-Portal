"""
Data-access layer for the `attendance` collection.
"""
from datetime import date, datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.attendance import AttendanceInDB
from app.utils.pagination import PaginationParams


def _doc_to_attendance(doc: dict[str, Any]) -> AttendanceInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return AttendanceInDB(**doc)


def _date_to_str(d: date) -> str:
    return d.isoformat()


class AttendanceRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.attendance

    async def upsert_one(self, record: dict[str, Any]) -> None:
        """Upsert keyed on (course_id, student_id, date) - marking twice for the
        same day updates the existing entry instead of creating a duplicate."""
        now = datetime.now(timezone.utc)
        record = dict(record)
        record["date"] = _date_to_str(record["date"])
        key = {
            "course_id": record["course_id"],
            "student_id": record["student_id"],
            "date": record["date"],
        }
        update_fields = dict(record)
        update_fields["updated_at"] = now
        await self.collection.update_one(
            key,
            {"$set": update_fields, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )

    async def get_by_id(self, attendance_id: str) -> Optional[AttendanceInDB]:
        try:
            oid = ObjectId(attendance_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_attendance(doc) if doc else None

    async def update_status(self, attendance_id: str, status: str) -> Optional[AttendanceInDB]:
        await self.collection.update_one(
            {"_id": ObjectId(attendance_id)},
            {"$set": {"status": status, "updated_at": datetime.now(timezone.utc)}},
        )
        return await self.get_by_id(attendance_id)

    async def list_for_course_date(self, course_id: str, on_date: date) -> list[AttendanceInDB]:
        cursor = self.collection.find({"course_id": course_id, "date": _date_to_str(on_date)})
        docs = await cursor.to_list(length=None)
        return [_doc_to_attendance(doc) for doc in docs]

    def _build_filter(
        self,
        course_id: Optional[str],
        student_id: Optional[str],
        department: Optional[str],
        from_date: Optional[date],
        to_date: Optional[date],
    ) -> dict[str, Any]:
        query: dict[str, Any] = {}
        if course_id:
            query["course_id"] = course_id
        if student_id:
            query["student_id"] = student_id
        if department:
            query["department"] = department
        if from_date or to_date:
            date_query: dict[str, Any] = {}
            if from_date:
                date_query["$gte"] = _date_to_str(from_date)
            if to_date:
                date_query["$lte"] = _date_to_str(to_date)
            query["date"] = date_query
        return query

    async def list_paginated(
        self,
        pagination: PaginationParams,
        course_id: Optional[str] = None,
        student_id: Optional[str] = None,
        department: Optional[str] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> tuple[list[AttendanceInDB], int]:
        query = self._build_filter(course_id, student_id, department, from_date, to_date)
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort(pagination.sort_by, pagination.mongo_sort_direction)
            .skip(pagination.skip)
            .limit(pagination.page_size)
        )
        docs = await cursor.to_list(length=pagination.page_size)
        return [_doc_to_attendance(doc) for doc in docs], total

    async def list_all_matching(
        self,
        course_id: Optional[str] = None,
        student_id: Optional[str] = None,
        department: Optional[str] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> list[AttendanceInDB]:
        query = self._build_filter(course_id, student_id, department, from_date, to_date)
        cursor = self.collection.find(query).sort("date", -1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_attendance(doc) for doc in docs]

    async def monthly_report_rows(self, course_id: str, year: int, month: int) -> list[dict[str, Any]]:
        start = f"{year:04d}-{month:02d}-01"
        # Simple, correct next-month boundary without extra date-math libs.
        next_year, next_month = (year + 1, 1) if month == 12 else (year, month + 1)
        end = f"{next_year:04d}-{next_month:02d}-01"

        pipeline = [
            {"$match": {"course_id": course_id, "date": {"$gte": start, "$lt": end}}},
            {
                "$group": {
                    "_id": "$student_id",
                    "student_name": {"$first": "$student_name"},
                    "roll_number": {"$first": "$roll_number"},
                    "total_days": {"$sum": 1},
                    "present_days": {"$sum": {"$cond": [{"$eq": ["$status", "present"]}, 1, 0]}},
                    "absent_days": {"$sum": {"$cond": [{"$eq": ["$status", "absent"]}, 1, 0]}},
                    "late_days": {"$sum": {"$cond": [{"$eq": ["$status", "late"]}, 1, 0]}},
                    "excused_days": {"$sum": {"$cond": [{"$eq": ["$status", "excused"]}, 1, 0]}},
                }
            },
            {"$sort": {"roll_number": 1}},
        ]
        cursor = self.collection.aggregate(pipeline)
        return await cursor.to_list(length=None)

    async def student_summary(self, student_id: str, course_id: Optional[str] = None) -> dict[str, Any]:
        query: dict[str, Any] = {"student_id": student_id}
        if course_id:
            query["course_id"] = course_id
        pipeline = [
            {"$match": query},
            {
                "$group": {
                    "_id": None,
                    "total_days": {"$sum": 1},
                    "present_days": {"$sum": {"$cond": [{"$eq": ["$status", "present"]}, 1, 0]}},
                    "absent_days": {"$sum": {"$cond": [{"$eq": ["$status", "absent"]}, 1, 0]}},
                    "late_days": {"$sum": {"$cond": [{"$eq": ["$status", "late"]}, 1, 0]}},
                    "excused_days": {"$sum": {"$cond": [{"$eq": ["$status", "excused"]}, 1, 0]}},
                }
            },
        ]
        cursor = self.collection.aggregate(pipeline)
        results = await cursor.to_list(length=1)
        if not results:
            return {"total_days": 0, "present_days": 0, "absent_days": 0, "late_days": 0, "excused_days": 0}
        return results[0]

    async def overall_percentage(self) -> float:
        """Institution-wide attendance percentage across every record ever marked."""
        pipeline = [
            {
                "$group": {
                    "_id": None,
                    "total": {"$sum": 1},
                    "present": {"$sum": {"$cond": [{"$eq": ["$status", "present"]}, 1, 0]}},
                }
            },
        ]
        results = await self.collection.aggregate(pipeline).to_list(length=1)
        if not results or results[0]["total"] == 0:
            return 0.0
        return round((results[0]["present"] / results[0]["total"]) * 100, 1)
