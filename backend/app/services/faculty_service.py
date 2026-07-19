"""
Faculty business logic. No login account is provisioned here (faculty are
not an auth role in this app) - this is pure CRUD + assignment logic with
audit trail entries, matching the Student module's structure.
"""
import logging

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.exceptions import ConflictError, NotFoundError
from app.models.faculty import (
    FacultyCreateRequest,
    FacultyInDB,
    FacultyUpdateRequest,
)
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.faculty_repository import FacultyRepository
from app.utils.pagination import PaginationParams

logger = logging.getLogger(__name__)


class FacultyService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.faculty = FacultyRepository(db)
        self.audit = AuditLogRepository(db)

    async def create_faculty(self, payload: FacultyCreateRequest, actor_user_id: str) -> FacultyInDB:
        if await self.faculty.get_by_email(payload.email):
            raise ConflictError("A faculty member with this email already exists")
        if await self.faculty.get_by_employee_id(payload.employee_id):
            raise ConflictError("A faculty member with this employee ID already exists")

        data = payload.model_dump()
        data["email"] = payload.email.lower()
        data["status"] = "active"
        faculty = await self.faculty.create(data)

        await self.audit.record(
            action="create",
            entity_type="faculty",
            entity_id=faculty.id,
            performed_by=actor_user_id,
            details={"employee_id": faculty.employee_id, "email": faculty.email},
        )
        logger.info("Faculty created: %s (employee_id=%s)", faculty.email, faculty.employee_id)
        return faculty

    async def get_faculty(self, faculty_id: str) -> FacultyInDB:
        faculty = await self.faculty.get_by_id(faculty_id)
        if not faculty:
            raise NotFoundError("Faculty member not found")
        return faculty

    async def update_faculty(
        self, faculty_id: str, payload: FacultyUpdateRequest, actor_user_id: str
    ) -> FacultyInDB:
        existing = await self.get_faculty(faculty_id)

        if payload.employee_id and payload.employee_id != existing.employee_id:
            duplicate = await self.faculty.get_by_employee_id(payload.employee_id)
            if duplicate:
                raise ConflictError("A faculty member with this employee ID already exists")

        updates = payload.model_dump(exclude_unset=True, exclude_none=True)
        if not updates:
            return existing

        faculty = await self.faculty.update(faculty_id, updates)
        await self.audit.record(
            action="update",
            entity_type="faculty",
            entity_id=faculty_id,
            performed_by=actor_user_id,
            details=updates,
        )
        logger.info("Faculty updated: %s", faculty.email)
        return faculty

    async def assign_subjects(self, faculty_id: str, subjects: list[str], actor_user_id: str) -> FacultyInDB:
        await self.get_faculty(faculty_id)
        faculty = await self.faculty.update(faculty_id, {"subjects": subjects})
        await self.audit.record(
            action="update",
            entity_type="faculty",
            entity_id=faculty_id,
            performed_by=actor_user_id,
            details={"subjects": subjects},
        )
        return faculty

    async def assign_courses(self, faculty_id: str, courses: list[str], actor_user_id: str) -> FacultyInDB:
        await self.get_faculty(faculty_id)
        faculty = await self.faculty.update(faculty_id, {"courses": courses})
        await self.audit.record(
            action="update",
            entity_type="faculty",
            entity_id=faculty_id,
            performed_by=actor_user_id,
            details={"courses": courses},
        )
        return faculty

    async def delete_faculty(self, faculty_id: str, actor_user_id: str) -> None:
        faculty = await self.get_faculty(faculty_id)
        await self.faculty.delete(faculty_id)
        await self.audit.record(
            action="delete",
            entity_type="faculty",
            entity_id=faculty_id,
            performed_by=actor_user_id,
            details={"employee_id": faculty.employee_id, "email": faculty.email},
        )
        logger.info("Faculty deleted: %s", faculty.email)

    async def set_photo(self, faculty_id: str, photo_url: str, actor_user_id: str) -> FacultyInDB:
        faculty = await self.faculty.update(faculty_id, {"photo_url": photo_url})
        await self.audit.record(
            action="update",
            entity_type="faculty",
            entity_id=faculty_id,
            performed_by=actor_user_id,
            details={"photo_url": photo_url},
        )
        return faculty

    async def list_faculty(
        self,
        pagination: PaginationParams,
        search: str | None,
        department: str | None,
        designation: str | None,
        status: str | None,
    ):
        return await self.faculty.list_paginated(pagination, search, department, designation, status)

    async def list_all_for_export(
        self,
        search: str | None,
        department: str | None,
        designation: str | None,
        status: str | None,
    ) -> list[FacultyInDB]:
        return await self.faculty.list_all_matching(search, department, designation, status)
