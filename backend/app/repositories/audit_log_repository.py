"""
Data-access layer for the `audit_logs` collection. Every module's service
layer calls `AuditLogRepository.record(...)` after a successful mutation so
there's a durable trail of who changed what and when.
"""
from datetime import datetime, timezone
from typing import Any, Optional

from motor.motor_asyncio import AsyncIOMotorDatabase


class AuditLogRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.audit_logs

    async def record(
        self,
        action: str,
        entity_type: str,
        entity_id: str,
        performed_by: str,
        details: Optional[dict[str, Any]] = None,
    ) -> None:
        await self.collection.insert_one(
            {
                "action": action,  # "create" | "update" | "delete"
                "entity_type": entity_type,  # e.g. "student"
                "entity_id": entity_id,
                "performed_by": performed_by,  # user_id of the actor
                "details": details or {},
                "timestamp": datetime.now(timezone.utc),
            }
        )

    async def list_for_entity(self, entity_type: str, entity_id: str) -> list[dict[str, Any]]:
        cursor = self.collection.find(
            {"entity_type": entity_type, "entity_id": entity_id}
        ).sort("timestamp", -1)
        return await cursor.to_list(length=200)

    async def list_recent(self, limit: int = 100) -> list[dict[str, Any]]:
        cursor = self.collection.find({}).sort("timestamp", -1)
        return await cursor.to_list(length=limit)

    def _build_filter(
        self,
        entity_type: Optional[str],
        action: Optional[str],
        performed_by: Optional[str],
    ) -> dict[str, Any]:
        query: dict[str, Any] = {}
        if entity_type:
            query["entity_type"] = entity_type
        if action:
            query["action"] = action
        if performed_by:
            query["performed_by"] = performed_by
        return query

    async def list_paginated(
        self,
        page: int,
        page_size: int,
        entity_type: Optional[str] = None,
        action: Optional[str] = None,
        performed_by: Optional[str] = None,
    ) -> tuple[list[dict[str, Any]], int]:
        query = self._build_filter(entity_type, action, performed_by)
        total = await self.collection.count_documents(query)
        skip = (page - 1) * page_size
        cursor = self.collection.find(query).sort("timestamp", -1).skip(skip).limit(page_size)
        docs = await cursor.to_list(length=page_size)
        return docs, total
