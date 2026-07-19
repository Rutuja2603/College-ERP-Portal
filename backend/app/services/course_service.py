"""
Course business logic. Assigning faculty validates the faculty member
exists and denormalizes their name onto the course for fast list rendering.
Enrolling students validates each student exists and enforces the
course's `capacity` limit.
"""
import logging

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.exceptions import ConflictError, NotFoundError, ValidationAppError
from app.models.course import (
    CourseCreateRequest,
    CourseInDB,
    CourseUpdateRequest,
)
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.course_repository import CourseRepository
from app.repositories.faculty_repository import FacultyRepository
from app.repositories.student_repository import StudentRepository
from app.utils.pagination import PaginationParams

logger = logging.getLogger(__name__)


class CourseService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.courses = CourseRepository(db)
        self.faculty = FacultyRepository(db)
        self.students = StudentRepository(db)
        self.audit = AuditLogRepository(db)

    async def create_course(self, payload: CourseCreateRequest, actor_user_id: str) -> CourseInDB:
        if await self.courses.get_by_code(payload.course_code):
            raise ConflictError("A course with this course code already exists")

        data = payload.model_dump()
        data["status"] = "active"
        data["faculty_id"] = None
        data["faculty_name"] = None
        data["enrolled_student_ids"] = []
        course = await self.courses.create(data)

        await self.audit.record(
            action="create",
            entity_type="course",
            entity_id=course.id,
            performed_by=actor_user_id,
            details={"course_code": course.course_code, "course_name": course.course_name},
        )
        logger.info("Course created: %s (%s)", course.course_name, course.course_code)
        return course

    async def get_course(self, course_id: str) -> CourseInDB:
        course = await self.courses.get_by_id(course_id)
        if not course:
            raise NotFoundError("Course not found")
        return course

    async def update_course(
        self, course_id: str, payload: CourseUpdateRequest, actor_user_id: str
    ) -> CourseInDB:
        existing = await self.get_course(course_id)

        updates = payload.model_dump(exclude_unset=True, exclude_none=True)
        if not updates:
            return existing

        # Guard against shrinking capacity below current enrollment.
        if "capacity" in updates and updates["capacity"] < len(existing.enrolled_student_ids):
            raise ValidationAppError(
                f"Cannot set capacity below the current enrollment "
                f"({len(existing.enrolled_student_ids)} students already enrolled)"
            )

        course = await self.courses.update(course_id, updates)
        await self.audit.record(
            action="update",
            entity_type="course",
            entity_id=course_id,
            performed_by=actor_user_id,
            details=updates,
        )
        logger.info("Course updated: %s", course.course_code)
        return course

    async def delete_course(self, course_id: str, actor_user_id: str) -> None:
        course = await self.get_course(course_id)
        await self.courses.delete(course_id)
        await self.audit.record(
            action="delete",
            entity_type="course",
            entity_id=course_id,
            performed_by=actor_user_id,
            details={"course_code": course.course_code, "course_name": course.course_name},
        )
        logger.info("Course deleted: %s", course.course_code)

    async def assign_faculty(
        self, course_id: str, faculty_id: str | None, actor_user_id: str
    ) -> CourseInDB:
        await self.get_course(course_id)

        faculty_name = None
        if faculty_id:
            faculty = await self.faculty.get_by_id(faculty_id)
            if not faculty:
                raise NotFoundError("Faculty member not found")
            faculty_name = faculty.full_name

        course = await self.courses.update(
            course_id, {"faculty_id": faculty_id, "faculty_name": faculty_name}
        )
        await self.audit.record(
            action="update",
            entity_type="course",
            entity_id=course_id,
            performed_by=actor_user_id,
            details={"faculty_id": faculty_id},
        )
        return course

    async def enroll_students(
        self, course_id: str, student_ids: list[str], actor_user_id: str
    ) -> CourseInDB:
        course = await self.get_course(course_id)

        unique_ids = list(dict.fromkeys(student_ids))  # de-dupe, preserve order
        if len(unique_ids) > course.capacity:
            raise ValidationAppError(
                f"Cannot enroll {len(unique_ids)} students - this course's capacity is {course.capacity}"
            )

        for student_id in unique_ids:
            if not await self.students.get_by_id(student_id):
                raise NotFoundError(f"Student not found: {student_id}")

        updated = await self.courses.update(course_id, {"enrolled_student_ids": unique_ids})
        await self.audit.record(
            action="update",
            entity_type="course",
            entity_id=course_id,
            performed_by=actor_user_id,
            details={"enrolled_count": len(unique_ids)},
        )
        logger.info("Course %s enrollment updated: %d students", course.course_code, len(unique_ids))
        return updated

    async def list_courses(
        self,
        pagination: PaginationParams,
        search: str | None,
        department: str | None,
        semester: int | None,
        status: str | None,
    ):
        return await self.courses.list_paginated(pagination, search, department, semester, status)

    async def list_all_for_export(
        self,
        search: str | None,
        department: str | None,
        semester: int | None,
        status: str | None,
    ) -> list[CourseInDB]:
        return await self.courses.list_all_matching(search, department, semester, status)
