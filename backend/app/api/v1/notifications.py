"""
Admin-only Notifications API routes.
"""
from typing import Optional

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.common import MessageResponse, PaginatedResponse
from app.models.notification import (
    NotificationCreateRequest,
    NotificationOut,
    NotificationType,
)
from app.models.user import UserInDB
from app.services.notification_service import NotificationService
from app.utils.pagination import PaginationParams

router = APIRouter(prefix="/admin/notifications", tags=["Admin - Notifications"])


def get_notification_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> NotificationService:
    return NotificationService(db)


@router.post("", response_model=NotificationOut, summary="Send a notification/announcement")
async def send_notification(
    payload: NotificationCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: NotificationService = Depends(get_notification_service),
):
    notification = await service.send_notification(payload, actor_user_id=current_user.id)
    return NotificationOut(**notification.model_dump())


@router.get("", response_model=PaginatedResponse[NotificationOut], summary="List sent notifications")
async def list_notifications(
    notification_type: Optional[NotificationType] = None,
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_admin),
    service: NotificationService = Depends(get_notification_service),
):
    notifications, total = await service.list_notifications(
        pagination, notification_type.value if notification_type else None
    )
    return PaginatedResponse(
        items=[NotificationOut(**n.model_dump()) for n in notifications],
        meta=pagination.build_meta(total),
    )


@router.delete("/{notification_id}", response_model=MessageResponse, summary="Delete/retract a notification")
async def delete_notification(
    notification_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: NotificationService = Depends(get_notification_service),
):
    await service.delete_notification(notification_id, actor_user_id=current_user.id)
    return MessageResponse(message="Notification deleted")
