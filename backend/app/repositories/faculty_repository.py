"""
Data-access layer for the `faculty` collection. Structured identically to
`student_repository.py` for consistency across modules.
"""
from datetime import date, datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.faculty import FacultyInDB
from app.utils.pagination import PaginationParams


def _doc_to_faculty(doc: dict[str, Any]) -> FacultyInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return FacultyInDB(**doc)


def _serialize_dates(data: dict[str, Any]) -> dict[str, Any]:
    result = dict(data)
    for key, value in result.items():
        if isinstance(value, date) and not isinstance(value, datetime):
            result[key] = value.isoformat()
    return result


class FacultyRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.faculty

    async def create(self, data: dict[str, Any]) -> FacultyInDB:
        now = datetime.now(timezone.utc)
        payload = _serialize_dates(data)
        payload["created_at"] = now
        payload["updated_at"] = now
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_faculty(created)

    async def get_by_id(self, faculty_id: str) -> Optional[FacultyInDB]:
        try:
            oid = ObjectId(faculty_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_faculty(doc) if doc else None

    async def get_by_email(self, email: str) -> Optional[FacultyInDB]:
        doc = await self.collection.find_one({"email": email.lower()})
        return _doc_to_faculty(doc) if doc else None

    async def get_by_employee_id(self, employee_id: str) -> Optional[FacultyInDB]:
        doc = await self.collection.find_one({"employee_id": employee_id})
        return _doc_to_faculty(doc) if doc else None

    async def update(self, faculty_id: str, updates: dict[str, Any]) -> Optional[FacultyInDB]:
        payload = _serialize_dates(updates)
        payload["updated_at"] = datetime.now(timezone.utc)
        await self.collection.update_one({"_id": ObjectId(faculty_id)}, {"$set": payload})
        return await self.get_by_id(faculty_id)

    async def delete(self, faculty_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(faculty_id)})
        return result.deleted_count > 0

    def _build_filter(
        self,
        search: Optional[str],
        department: Optional[str],
        designation: Optional[str],
        status: Optional[str],
    ) -> dict[str, Any]:
        query: dict[str, Any] = {}
        if search:
            query["$or"] = [
                {"full_name": {"$regex": search, "$options": "i"}},
                {"email": {"$regex": search, "$options": "i"}},
                {"employee_id": {"$regex": search, "$options": "i"}},
            ]
        if department:
            query["department"] = department
        if designation:
            query["designation"] = designation
        if status:
            query["status"] = status
        return query

    async def list_paginated(
        self,
        pagination: PaginationParams,
        search: Optional[str] = None,
        department: Optional[str] = None,
        designation: Optional[str] = None,
        status: Optional[str] = None,
    ) -> tuple[list[FacultyInDB], int]:
        query = self._build_filter(search, department, designation, status)
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort(pagination.sort_by, pagination.mongo_sort_direction)
            .skip(pagination.skip)
            .limit(pagination.page_size)
        )
        docs = await cursor.to_list(length=pagination.page_size)
        return [_doc_to_faculty(doc) for doc in docs], total

    async def list_all_matching(
        self,
        search: Optional[str] = None,
        department: Optional[str] = None,
        designation: Optional[str] = None,
        status: Optional[str] = None,
    ) -> list[FacultyInDB]:
        query = self._build_filter(search, department, designation, status)
        cursor = self.collection.find(query).sort("created_at", -1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_faculty(doc) for doc in docs]

    async def count_all(self) -> int:
        return await self.collection.count_documents({})
