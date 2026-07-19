"""
Data-access layer for the `students` collection.
"""
from datetime import date, datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.student import StudentInDB
from app.utils.pagination import PaginationParams


def _doc_to_student(doc: dict[str, Any]) -> StudentInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    doc["user_id"] = str(doc["user_id"])
    return StudentInDB(**doc)


def _serialize_dates(data: dict[str, Any]) -> dict[str, Any]:
    """Convert `date` objects to ISO strings for Mongo storage (Mongo has no
    native date-only type; storing as string keeps sorting/comparison simple)."""
    result = dict(data)
    for key, value in result.items():
        if isinstance(value, date) and not isinstance(value, datetime):
            result[key] = value.isoformat()
    return result


class StudentRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.students

    async def create(self, data: dict[str, Any]) -> StudentInDB:
        now = datetime.now(timezone.utc)
        payload = _serialize_dates(data)
        payload["created_at"] = now
        payload["updated_at"] = now
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_student(created)

    async def get_by_id(self, student_id: str) -> Optional[StudentInDB]:
        try:
            oid = ObjectId(student_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_student(doc) if doc else None

    async def get_by_user_id(self, user_id: str) -> Optional[StudentInDB]:
        doc = await self.collection.find_one({"user_id": user_id})
        return _doc_to_student(doc) if doc else None

    async def get_by_roll_number(self, roll_number: str) -> Optional[StudentInDB]:
        doc = await self.collection.find_one({"roll_number": roll_number})
        return _doc_to_student(doc) if doc else None

    async def get_by_email(self, email: str) -> Optional[StudentInDB]:
        doc = await self.collection.find_one({"email": email.lower()})
        return _doc_to_student(doc) if doc else None

    async def update(self, student_id: str, updates: dict[str, Any]) -> Optional[StudentInDB]:
        payload = _serialize_dates(updates)
        payload["updated_at"] = datetime.now(timezone.utc)
        await self.collection.update_one({"_id": ObjectId(student_id)}, {"$set": payload})
        return await self.get_by_id(student_id)

    async def delete(self, student_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(student_id)})
        return result.deleted_count > 0

    def _build_filter(
        self,
        search: Optional[str],
        department: Optional[str],
        semester: Optional[int],
        status: Optional[str],
    ) -> dict[str, Any]:
        query: dict[str, Any] = {}
        if search:
            query["$or"] = [
                {"full_name": {"$regex": search, "$options": "i"}},
                {"email": {"$regex": search, "$options": "i"}},
                {"roll_number": {"$regex": search, "$options": "i"}},
            ]
        if department:
            query["department"] = department
        if semester is not None:
            query["semester"] = semester
        if status:
            query["status"] = status
        return query

    async def list_paginated(
        self,
        pagination: PaginationParams,
        search: Optional[str] = None,
        department: Optional[str] = None,
        semester: Optional[int] = None,
        status: Optional[str] = None,
    ) -> tuple[list[StudentInDB], int]:
        query = self._build_filter(search, department, semester, status)
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort(pagination.sort_by, pagination.mongo_sort_direction)
            .skip(pagination.skip)
            .limit(pagination.page_size)
        )
        docs = await cursor.to_list(length=pagination.page_size)
        return [_doc_to_student(doc) for doc in docs], total

    async def list_all_matching(
        self,
        search: Optional[str] = None,
        department: Optional[str] = None,
        semester: Optional[int] = None,
        status: Optional[str] = None,
    ) -> list[StudentInDB]:
        """Used by export endpoints - returns every matching record, unpaginated."""
        query = self._build_filter(search, department, semester, status)
        cursor = self.collection.find(query).sort("created_at", -1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_student(doc) for doc in docs]

    async def count_all(self) -> int:
        return await self.collection.count_documents({})

    async def count_by_department(self) -> list[dict[str, Any]]:
        pipeline = [{"$group": {"_id": "$department", "count": {"$sum": 1}}}]
        return await self.collection.aggregate(pipeline).to_list(length=None)

    async def admissions_by_month(self, months: int = 12) -> list[dict[str, Any]]:
        """Admission counts grouped by 'YYYY-MM', for the last `months` months.
        Done in Python rather than via aggregation ($substrCP isn't universally
        supported across Mongo-compatible backends) - fine at this data scale."""
        docs = await self.collection.find({}, {"admission_date": 1}).to_list(length=None)
        counts: dict[str, int] = {}
        for doc in docs:
            admission_date = doc.get("admission_date")
            if not admission_date:
                continue
            month_key = str(admission_date)[:7]
            counts[month_key] = counts.get(month_key, 0) + 1
        sorted_months = sorted(counts.keys())[-months:]
        return [{"_id": m, "count": counts[m]} for m in sorted_months]
