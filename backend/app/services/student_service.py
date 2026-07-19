"""
Student business logic. Creating a student also provisions their login
`User` account (role=student) with a random temporary password, and sends
a verification email (reusing the existing email/verification flow).
"""
import logging
import secrets
import string

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.exceptions import ConflictError, NotFoundError
from app.core.security import create_email_verification_token, hash_password
from app.models.student import (
    StudentCreateRequest,
    StudentInDB,
    StudentUpdateRequest,
)
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.student_repository import StudentRepository
from app.repositories.user_repository import UserRepository
from app.services.email_service import EmailService
from app.utils.pagination import PaginationParams

logger = logging.getLogger(__name__)


def _generate_temp_password(length: int = 12) -> str:
    alphabet = string.ascii_letters + string.digits
    while True:
        candidate = "".join(secrets.choice(alphabet) for _ in range(length))
        if (
            any(c.isupper() for c in candidate)
            and any(c.islower() for c in candidate)
            and any(c.isdigit() for c in candidate)
        ):
            return candidate


class StudentService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.students = StudentRepository(db)
        self.users = UserRepository(db)
        self.audit = AuditLogRepository(db)

    async def create_student(
        self, payload: StudentCreateRequest, actor_user_id: str
    ) -> tuple[StudentInDB, str | None, str | None]:
        """Returns (student, dev_temp_password, dev_verification_url). The dev_*
        values are only populated when no real SMTP server is configured, so the
        admin UI can surface them directly instead of requiring console access."""
        if await self.users.get_by_email(payload.email):
            raise ConflictError("An account with this email already exists")
        if await self.students.get_by_roll_number(payload.roll_number):
            raise ConflictError("A student with this roll number already exists")

        temp_password = _generate_temp_password()
        user = await self.users.create(
            {
                "full_name": payload.full_name,
                "email": payload.email.lower(),
                "hashed_password": hash_password(temp_password),
                "role": "student",
                "is_active": True,
                "is_email_verified": False,
            }
        )

        student_data = payload.model_dump()
        student_data["email"] = payload.email.lower()
        student_data["user_id"] = user.id
        student_data["status"] = "active"
        student = await self.students.create(student_data)

        verify_token = create_email_verification_token(user.id)
        await EmailService.send_verification_email(user.email, user.full_name, verify_token)
        await EmailService.send_new_account_email(user.email, user.full_name, temp_password)

        await self.audit.record(
            action="create",
            entity_type="student",
            entity_id=student.id,
            performed_by=actor_user_id,
            details={"roll_number": student.roll_number, "email": student.email},
        )
        logger.info("Student created: %s (roll=%s)", student.email, student.roll_number)

        dev_mode = not settings.SMTP_HOST
        dev_verification_url = (
            f"{settings.FRONTEND_URL}/verify-email?token={verify_token}" if dev_mode else None
        )
        return student, (temp_password if dev_mode else None), dev_verification_url

    async def get_student(self, student_id: str) -> StudentInDB:
        student = await self.students.get_by_id(student_id)
        if not student:
            raise NotFoundError("Student not found")
        return student

    async def get_student_by_user_id(self, user_id: str) -> StudentInDB:
        student = await self.students.get_by_user_id(user_id)
        if not student:
            raise NotFoundError("Student profile not found for this account")
        return student

    async def update_student(
        self, student_id: str, payload: StudentUpdateRequest, actor_user_id: str
    ) -> StudentInDB:
        existing = await self.get_student(student_id)

        if payload.roll_number and payload.roll_number != existing.roll_number:
            duplicate = await self.students.get_by_roll_number(payload.roll_number)
            if duplicate:
                raise ConflictError("A student with this roll number already exists")

        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        if not updates:
            return existing

        student = await self.students.update(student_id, updates)

        # Keep the linked user's display name in sync if it changed.
        if "full_name" in updates:
            await self.users.update(existing.user_id, {"full_name": updates["full_name"]})

        await self.audit.record(
            action="update",
            entity_type="student",
            entity_id=student_id,
            performed_by=actor_user_id,
            details=updates,
        )
        logger.info("Student updated: %s", student.email)
        return student

    async def delete_student(self, student_id: str, actor_user_id: str) -> None:
        student = await self.get_student(student_id)
        await self.students.delete(student_id)
        # Deactivate (don't hard-delete) the linked login account so historical
        # records referencing this user_id (audit logs, etc.) remain valid.
        await self.users.update(student.user_id, {"is_active": False})

        await self.audit.record(
            action="delete",
            entity_type="student",
            entity_id=student_id,
            performed_by=actor_user_id,
            details={"roll_number": student.roll_number, "email": student.email},
        )
        logger.info("Student deleted: %s", student.email)

    async def set_photo(self, student_id: str, photo_url: str, actor_user_id: str) -> StudentInDB:
        student = await self.students.update(student_id, {"photo_url": photo_url})
        await self.audit.record(
            action="update",
            entity_type="student",
            entity_id=student_id,
            performed_by=actor_user_id,
            details={"photo_url": photo_url},
        )
        return student

    async def list_students(
        self,
        pagination: PaginationParams,
        search: str | None,
        department: str | None,
        semester: int | None,
        status: str | None,
    ):
        return await self.students.list_paginated(pagination, search, department, semester, status)

    async def list_all_for_export(
        self,
        search: str | None,
        department: str | None,
        semester: int | None,
        status: str | None,
    ) -> list[StudentInDB]:
        return await self.students.list_all_matching(search, department, semester, status)
