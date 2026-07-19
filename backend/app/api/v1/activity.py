"""
Admin-only Activity History route - a read-only view over the audit
trail every module writes to on create/update/delete.
"""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.activity import ActivityLogEntry
from app.models.common import PaginatedResponse, PaginationMeta
from app.models.user import UserInDB
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.user_repository import UserRepository

router = APIRouter(prefix="/admin/activity-log", tags=["Admin - Activity Log"])

ENTITY_TYPES = ["student", "faculty", "course", "attendance", "result", "fee", "notification"]


@router.get("", response_model=PaginatedResponse[ActivityLogEntry], summary="List recent activity/audit trail")
async def list_activity(
    entity_type: Optional[str] = None,
    action: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    audit_repo = AuditLogRepository(db)
    users_repo = UserRepository(db)

    docs, total = await audit_repo.list_paginated(page, page_size, entity_type, action)

    # Resolve actor names in one batch rather than one lookup per row.
    actor_ids = {doc["performed_by"] for doc in docs}
    name_by_id: dict[str, str] = {}
    for actor_id in actor_ids:
        user = await users_repo.get_by_id(actor_id)
        name_by_id[actor_id] = user.full_name if user else "Unknown user"

    items = [
        ActivityLogEntry(
            id=str(doc["_id"]),
            action=doc["action"],
            entity_type=doc["entity_type"],
            entity_id=doc["entity_id"],
            performed_by=doc["performed_by"],
            performed_by_name=name_by_id.get(doc["performed_by"], "Unknown user"),
            details=doc.get("details", {}),
            timestamp=doc["timestamp"],
        )
        for doc in docs
    ]

    total_pages = max(1, -(-total // page_size))
    return PaginatedResponse(
        items=items,
        meta=PaginationMeta(page=page, page_size=page_size, total_items=total, total_pages=total_pages),
    )


@router.get("/entity-types", summary="List the entity types that appear in the activity log")
async def list_entity_types(current_user: UserInDB = Depends(require_admin)):
    return {"entity_types": ENTITY_TYPES}
