"""
Assignments business logic: creating assignments (validated against a real
course), submitting (with late-detection), and grading.
"""
import logging
from datetime import datetime, timezone

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.exceptions import ConflictError, NotFoundError
from app.models.assignment import (
    AssignmentCreateRequest,
    AssignmentInDB,
    GradeSubmissionRequest,
    SubmissionInDB,
)
from app.repositories.assignment_repository import AssignmentRepository
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.course_repository import CourseRepository
from app.repositories.student_repository import StudentRepository
from app.repositories.user_repository import UserRepository

logger = logging.getLogger(__name__)


class AssignmentService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.assignments = AssignmentRepository(db)
        self.courses = CourseRepository(db)
        self.students = StudentRepository(db)
        self.users = UserRepository(db)
        self.audit = AuditLogRepository(db)

    async def create_assignment(
        self, payload: AssignmentCreateRequest, actor_user_id: str
    ) -> AssignmentInDB:
        course = await self.courses.get_by_id(payload.course_id)
        if not course:
            raise NotFoundError("Course not found")
        actor = await self.users.get_by_id(actor_user_id)

        assignment = await self.assignments.create(
            {
                "title": payload.title,
                "description": payload.description,
                "course_id": course.id,
                "course_code": course.course_code,
                "course_name": course.course_name,
                "due_date": payload.due_date,
                "max_marks": payload.max_marks,
                "created_by": actor_user_id,
                "created_by_name": actor.full_name if actor else "Admin",
            }
        )
        await self.audit.record(
            action="create",
            entity_type="assignment",
            entity_id=assignment.id,
            performed_by=actor_user_id,
            details={"title": assignment.title, "course_code": course.course_code},
        )
        logger.info("Assignment created: %s (course=%s)", assignment.title, course.course_code)
        return assignment

    async def get_assignment(self, assignment_id: str) -> AssignmentInDB:
        assignment = await self.assignments.get_by_id(assignment_id)
        if not assignment:
            raise NotFoundError("Assignment not found")
        return assignment

    async def delete_assignment(self, assignment_id: str, actor_user_id: str) -> None:
        assignment = await self.get_assignment(assignment_id)
        await self.assignments.delete(assignment_id)
        await self.audit.record(
            action="delete",
            entity_type="assignment",
            entity_id=assignment_id,
            performed_by=actor_user_id,
            details={"title": assignment.title},
        )
        logger.info("Assignment deleted: %s", assignment_id)

    async def list_assignments(self, page: int, page_size: int, course_id: str | None):
        return await self.assignments.list_paginated(page, page_size, course_id)

    async def submit_assignment(
        self, assignment_id: str, student_id: str, file_url: str, original_filename: str
    ) -> SubmissionInDB:
        assignment = await self.get_assignment(assignment_id)
        student = await self.students.get_by_id(student_id)
        if not student:
            raise NotFoundError("Student not found")

        course = await self.courses.get_by_id(assignment.course_id)
        if not course or student_id not in course.enrolled_student_ids:
            raise ConflictError("You are not enrolled in the course this assignment belongs to")

        existing = await self.assignments.get_submission_for_student(assignment_id, student_id)
        if existing:
            raise ConflictError("You have already submitted this assignment")

        now = datetime.now(timezone.utc)
        due_date = assignment.due_date
        if due_date.tzinfo is None:
            due_date = due_date.replace(tzinfo=timezone.utc)
        status = "late" if now > due_date else "submitted"

        submission = await self.assignments.create_submission(
            {
                "assignment_id": assignment_id,
                "student_id": student.id,
                "student_name": student.full_name,
                "roll_number": student.roll_number,
                "file_url": file_url,
                "original_filename": original_filename,
                "status": status,
            }
        )
        logger.info("Submission received: %s for assignment %s (status=%s)", student.roll_number, assignment_id, status)
        return submission

    async def get_submissions_for_assignment(self, assignment_id: str) -> list[SubmissionInDB]:
        await self.get_assignment(assignment_id)  # 404s if missing
        return await self.assignments.list_submissions_for_assignment(assignment_id)

    async def grade_submission(
        self, submission_id: str, payload: GradeSubmissionRequest, actor_user_id: str
    ) -> SubmissionInDB:
        submission = await self.assignments.get_submission_by_id(submission_id)
        if not submission:
            raise NotFoundError("Submission not found")

        updated = await self.assignments.update_submission(
            submission_id,
            {
                "marks_obtained": payload.marks_obtained,
                "feedback": payload.feedback,
                "status": "graded",
                "graded_at": datetime.now(timezone.utc),
            },
        )
        await self.audit.record(
            action="update",
            entity_type="assignment",
            entity_id=submission_id,
            performed_by=actor_user_id,
            details={"graded": True, "marks_obtained": payload.marks_obtained},
        )
        logger.info("Submission graded: %s -> %s marks", submission_id, payload.marks_obtained)
        return updated

    async def list_for_student(self, student_id: str, course_ids: list[str]):
        assignments = await self.assignments.list_for_courses(course_ids)
        submissions_map = await self.assignments.get_submissions_map(
            [a.id for a in assignments], student_id
        )
        return assignments, submissions_map
