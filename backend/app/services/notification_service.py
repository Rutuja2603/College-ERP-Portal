"""
Notifications business logic: sending (with target validation against real
students), listing for admin/student, and read-tracking.
"""
import logging

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.exceptions import NotFoundError
from app.models.notification import (
    NotificationCreateRequest,
    NotificationInDB,
    NotificationOut,
    StudentNotificationOut,
    TargetType,
)
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.notification_repository import NotificationRepository
from app.repositories.student_repository import StudentRepository
from app.repositories.user_repository import UserRepository
from app.utils.pagination import PaginationParams

logger = logging.getLogger(__name__)


class NotificationService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.notifications = NotificationRepository(db)
        self.students = StudentRepository(db)
        self.users = UserRepository(db)
        self.audit = AuditLogRepository(db)

    async def send_notification(
        self, payload: NotificationCreateRequest, actor_user_id: str
    ) -> NotificationInDB:
        actor = await self.users.get_by_id(actor_user_id)
        target_student_name = None

        if payload.target_type == TargetType.STUDENT:
            student = await self.students.get_by_id(payload.target_student_id)
            if not student:
                raise NotFoundError("Target student not found")
            target_student_name = student.full_name

        data = payload.model_dump()
        data["notification_type"] = payload.notification_type.value
        data["target_type"] = payload.target_type.value
        data["target_department"] = payload.target_department.value if payload.target_department else None
        data["target_student_name"] = target_student_name
        data["created_by"] = actor_user_id
        data["created_by_name"] = actor.full_name if actor else "Admin"

        notification = await self.notifications.create(data)
        await self.audit.record(
            action="create",
            entity_type="notification",
            entity_id=notification.id,
            performed_by=actor_user_id,
            details={"title": notification.title, "target_type": notification.target_type.value},
        )
        logger.info("Notification sent: '%s' (target=%s)", notification.title, notification.target_type.value)
        return notification

    async def get_notification(self, notification_id: str) -> NotificationInDB:
        notification = await self.notifications.get_by_id(notification_id)
        if not notification:
            raise NotFoundError("Notification not found")
        return notification

    async def delete_notification(self, notification_id: str, actor_user_id: str) -> None:
        existing = await self.get_notification(notification_id)
        await self.notifications.delete(notification_id)
        await self.audit.record(
            action="delete",
            entity_type="notification",
            entity_id=notification_id,
            performed_by=actor_user_id,
            details={"title": existing.title},
        )
        logger.info("Notification deleted: %s", notification_id)

    async def list_notifications(self, pagination: PaginationParams, notification_type: str | None):
        return await self.notifications.list_paginated(pagination, notification_type)

    async def list_for_student(
        self, pagination: PaginationParams, student_id: str, department: str, semester: int
    ) -> tuple[list[StudentNotificationOut], int]:
        notifications, total = await self.notifications.list_for_student(
            pagination, student_id, department, semester
        )
        read_ids = await self.notifications.get_read_ids(student_id, [n.id for n in notifications])
        items = [
            StudentNotificationOut(**n.model_dump(), is_read=(n.id in read_ids)) for n in notifications
        ]
        return items, total

    async def unread_count(self, student_id: str, department: str, semester: int) -> int:
        return await self.notifications.count_unread_for_student(student_id, department, semester)

    async def mark_read(self, notification_id: str, student_id: str) -> None:
        await self.notifications.mark_read(notification_id, student_id)
