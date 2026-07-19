"""
Data-access layer for the `results` collection.
"""
from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.result import ResultInDB
from app.utils.pagination import PaginationParams


def _doc_to_result(doc: dict[str, Any]) -> ResultInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return ResultInDB(**doc)


class ResultRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.results

    async def create(self, data: dict[str, Any]) -> ResultInDB:
        now = datetime.now(timezone.utc)
        data["created_at"] = now
        data["updated_at"] = now
        result = await self.collection.insert_one(data)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_result(created)

    async def get_by_id(self, result_id: str) -> Optional[ResultInDB]:
        try:
            oid = ObjectId(result_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_result(doc) if doc else None

    async def get_by_student_course(self, student_id: str, course_id: str) -> Optional[ResultInDB]:
        doc = await self.collection.find_one({"student_id": student_id, "course_id": course_id})
        return _doc_to_result(doc) if doc else None

    async def update(self, result_id: str, updates: dict[str, Any]) -> Optional[ResultInDB]:
        updates["updated_at"] = datetime.now(timezone.utc)
        await self.collection.update_one({"_id": ObjectId(result_id)}, {"$set": updates})
        return await self.get_by_id(result_id)

    async def delete(self, result_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(result_id)})
        return result.deleted_count > 0

    def _build_filter(
        self,
        student_id: Optional[str],
        course_id: Optional[str],
        semester: Optional[int],
        department: Optional[str],
        status: Optional[str],
    ) -> dict[str, Any]:
        query: dict[str, Any] = {}
        if student_id:
            query["student_id"] = student_id
        if course_id:
            query["course_id"] = course_id
        if semester is not None:
            query["semester"] = semester
        if department:
            query["department"] = department
        if status:
            query["status"] = status
        return query

    async def list_paginated(
        self,
        pagination: PaginationParams,
        student_id: Optional[str] = None,
        course_id: Optional[str] = None,
        semester: Optional[int] = None,
        department: Optional[str] = None,
        status: Optional[str] = None,
    ) -> tuple[list[ResultInDB], int]:
        query = self._build_filter(student_id, course_id, semester, department, status)
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort(pagination.sort_by, pagination.mongo_sort_direction)
            .skip(pagination.skip)
            .limit(pagination.page_size)
        )
        docs = await cursor.to_list(length=pagination.page_size)
        return [_doc_to_result(doc) for doc in docs], total

    async def list_all_matching(
        self,
        student_id: Optional[str] = None,
        course_id: Optional[str] = None,
        semester: Optional[int] = None,
        department: Optional[str] = None,
        status: Optional[str] = None,
    ) -> list[ResultInDB]:
        query = self._build_filter(student_id, course_id, semester, department, status)
        cursor = self.collection.find(query).sort("created_at", -1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_result(doc) for doc in docs]

    async def list_for_student_semester(self, student_id: str, semester: int) -> list[ResultInDB]:
        cursor = self.collection.find({"student_id": student_id, "semester": semester}).sort("course_code", 1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_result(doc) for doc in docs]
