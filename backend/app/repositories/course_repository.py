"""
Data-access layer for the `courses` collection.
"""
from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.course import CourseInDB
from app.utils.pagination import PaginationParams


def _doc_to_course(doc: dict[str, Any]) -> CourseInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return CourseInDB(**doc)


class CourseRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.courses

    async def create(self, data: dict[str, Any]) -> CourseInDB:
        now = datetime.now(timezone.utc)
        data["created_at"] = now
        data["updated_at"] = now
        result = await self.collection.insert_one(data)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_course(created)

    async def get_by_id(self, course_id: str) -> Optional[CourseInDB]:
        try:
            oid = ObjectId(course_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_course(doc) if doc else None

    async def get_by_code(self, course_code: str) -> Optional[CourseInDB]:
        doc = await self.collection.find_one({"course_code": course_code})
        return _doc_to_course(doc) if doc else None

    async def update(self, course_id: str, updates: dict[str, Any]) -> Optional[CourseInDB]:
        updates["updated_at"] = datetime.now(timezone.utc)
        await self.collection.update_one({"_id": ObjectId(course_id)}, {"$set": updates})
        return await self.get_by_id(course_id)

    async def delete(self, course_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(course_id)})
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
                {"course_name": {"$regex": search, "$options": "i"}},
                {"course_code": {"$regex": search, "$options": "i"}},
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
    ) -> tuple[list[CourseInDB], int]:
        query = self._build_filter(search, department, semester, status)
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort(pagination.sort_by, pagination.mongo_sort_direction)
            .skip(pagination.skip)
            .limit(pagination.page_size)
        )
        docs = await cursor.to_list(length=pagination.page_size)
        return [_doc_to_course(doc) for doc in docs], total

    async def list_all_matching(
        self,
        search: Optional[str] = None,
        department: Optional[str] = None,
        semester: Optional[int] = None,
        status: Optional[str] = None,
    ) -> list[CourseInDB]:
        query = self._build_filter(search, department, semester, status)
        cursor = self.collection.find(query).sort("created_at", -1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_course(doc) for doc in docs]

    async def count_all(self) -> int:
        return await self.collection.count_documents({})

    async def enrollment_distribution(self, limit: int = 8) -> list[dict[str, Any]]:
        """Enrolled-student counts per course, most-enrolled first, for a
        pie/bar chart of course distribution."""
        pipeline = [
            {
                "$project": {
                    "course_name": 1,
                    "course_code": 1,
                    "enrolled_count": {"$size": {"$ifNull": ["$enrolled_student_ids", []]}},
                }
            },
            {"$sort": {"enrolled_count": -1}},
            {"$limit": limit},
        ]
        return await self.collection.aggregate(pipeline).to_list(length=None)

    async def list_by_faculty(self, faculty_id: str) -> list[CourseInDB]:
        cursor = self.collection.find({"faculty_id": faculty_id})
        docs = await cursor.to_list(length=None)
        return [_doc_to_course(doc) for doc in docs]
