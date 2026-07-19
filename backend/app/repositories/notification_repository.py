"""
Data-access layer for the `notifications` and `notification_reads`
collections.
"""
from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.notification import NotificationInDB
from app.utils.pagination import PaginationParams


def _doc_to_notification(doc: dict[str, Any]) -> NotificationInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return NotificationInDB(**doc)


class NotificationRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.notifications
        self.reads = db.notification_reads

    async def create(self, data: dict[str, Any]) -> NotificationInDB:
        data["created_at"] = datetime.now(timezone.utc)
        result = await self.collection.insert_one(data)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_notification(created)

    async def get_by_id(self, notification_id: str) -> Optional[NotificationInDB]:
        try:
            oid = ObjectId(notification_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_notification(doc) if doc else None

    async def delete(self, notification_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(notification_id)})
        return result.deleted_count > 0

    async def list_paginated(
        self, pagination: PaginationParams, notification_type: Optional[str] = None
    ) -> tuple[list[NotificationInDB], int]:
        query: dict[str, Any] = {}
        if notification_type:
            query["notification_type"] = notification_type
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort("created_at", -1)
            .skip(pagination.skip)
            .limit(pagination.page_size)
        )
        docs = await cursor.to_list(length=pagination.page_size)
        return [_doc_to_notification(doc) for doc in docs], total

    def _student_target_query(self, student_id: str, department: str, semester: int) -> dict[str, Any]:
        return {
            "$or": [
                {"target_type": "all"},
                {"target_type": "department", "target_department": department},
                {"target_type": "semester", "target_semester": semester},
                {"target_type": "student", "target_student_id": student_id},
            ]
        }

    async def list_for_student(
        self,
        pagination: PaginationParams,
        student_id: str,
        department: str,
        semester: int,
    ) -> tuple[list[NotificationInDB], int]:
        query = self._student_target_query(student_id, department, semester)
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort("created_at", -1)
            .skip(pagination.skip)
            .limit(pagination.page_size)
        )
        docs = await cursor.to_list(length=pagination.page_size)
        return [_doc_to_notification(doc) for doc in docs], total

    async def count_unread_for_student(self, student_id: str, department: str, semester: int) -> int:
        query = self._student_target_query(student_id, department, semester)
        all_matching_ids = await self.collection.find(query, {"_id": 1}).to_list(length=None)
        all_ids = [doc["_id"] for doc in all_matching_ids]
        if not all_ids:
            return 0
        read_ids = await self.reads.find(
            {"student_id": student_id, "notification_id": {"$in": [str(i) for i in all_ids]}}, {"notification_id": 1}
        ).to_list(length=None)
        read_set = {r["notification_id"] for r in read_ids}
        return len([i for i in all_ids if str(i) not in read_set])

    async def get_read_ids(self, student_id: str, notification_ids: list[str]) -> set[str]:
        docs = await self.reads.find(
            {"student_id": student_id, "notification_id": {"$in": notification_ids}}, {"notification_id": 1}
        ).to_list(length=None)
        return {d["notification_id"] for d in docs}

    async def mark_read(self, notification_id: str, student_id: str) -> None:
        await self.reads.update_one(
            {"notification_id": notification_id, "student_id": student_id},
            {"$set": {"read_at": datetime.now(timezone.utc)}},
            upsert=True,
        )
