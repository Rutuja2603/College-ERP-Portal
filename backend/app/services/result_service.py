"""
Results/Marks business logic: adding/editing marks (with grade and GPA
always derived, never stored independently of the marks), semester-wise
reports, and marksheet PDF data assembly.
"""
import logging

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.exceptions import ConflictError, NotFoundError
from app.models.result import (
    ResultCreateRequest,
    ResultInDB,
    ResultOut,
    ResultUpdateRequest,
    SemesterResultReport,
    calculate_grade,
)
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.course_repository import CourseRepository
from app.repositories.result_repository import ResultRepository
from app.repositories.student_repository import StudentRepository
from app.utils.pagination import PaginationParams

logger = logging.getLogger(__name__)


class ResultService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.results = ResultRepository(db)
        self.courses = CourseRepository(db)
        self.students = StudentRepository(db)
        self.audit = AuditLogRepository(db)

    async def add_result(self, payload: ResultCreateRequest, actor_user_id: str) -> ResultInDB:
        student = await self.students.get_by_id(payload.student_id)
        if not student:
            raise NotFoundError("Student not found")
        course = await self.courses.get_by_id(payload.course_id)
        if not course:
            raise NotFoundError("Course not found")
        if student.id not in course.enrolled_student_ids:
            raise ConflictError("This student is not enrolled in this course")
        if await self.results.get_by_student_course(payload.student_id, payload.course_id):
            raise ConflictError(
                "A result already exists for this student and course - edit it instead of adding a new one"
            )

        grade, grade_point, status = calculate_grade(payload.marks_obtained, payload.max_marks)

        result = await self.results.create(
            {
                "student_id": student.id,
                "student_name": student.full_name,
                "roll_number": student.roll_number,
                "department": student.department.value,
                "course_id": course.id,
                "course_code": course.course_code,
                "course_name": course.course_name,
                "credits": course.credits,
                "semester": course.semester,
                "marks_obtained": payload.marks_obtained,
                "max_marks": payload.max_marks,
                "grade": grade.value,
                "grade_point": grade_point,
                "status": status,
                "entered_by": actor_user_id,
            }
        )

        await self.audit.record(
            action="create",
            entity_type="result",
            entity_id=result.id,
            performed_by=actor_user_id,
            details={"student": student.roll_number, "course": course.course_code, "grade": grade.value},
        )
        logger.info("Result added: %s / %s -> %s", student.roll_number, course.course_code, grade.value)
        return result

    async def get_result(self, result_id: str) -> ResultInDB:
        result = await self.results.get_by_id(result_id)
        if not result:
            raise NotFoundError("Result not found")
        return result

    async def update_result(
        self, result_id: str, payload: ResultUpdateRequest, actor_user_id: str
    ) -> ResultInDB:
        existing = await self.get_result(result_id)
        max_marks = payload.max_marks if payload.max_marks is not None else existing.max_marks
        grade, grade_point, status = calculate_grade(payload.marks_obtained, max_marks)

        updates = {
            "marks_obtained": payload.marks_obtained,
            "max_marks": max_marks,
            "grade": grade.value,
            "grade_point": grade_point,
            "status": status,
        }
        result = await self.results.update(result_id, updates)
        await self.audit.record(
            action="update",
            entity_type="result",
            entity_id=result_id,
            performed_by=actor_user_id,
            details=updates,
        )
        logger.info("Result updated: %s -> grade %s", result_id, grade.value)
        return result

    async def delete_result(self, result_id: str, actor_user_id: str) -> None:
        existing = await self.get_result(result_id)
        await self.results.delete(result_id)
        await self.audit.record(
            action="delete",
            entity_type="result",
            entity_id=result_id,
            performed_by=actor_user_id,
            details={"student": existing.roll_number, "course": existing.course_code},
        )
        logger.info("Result deleted: %s", result_id)

    async def list_results(
        self,
        pagination: PaginationParams,
        student_id: str | None,
        course_id: str | None,
        semester: int | None,
        department: str | None,
        status: str | None,
    ):
        return await self.results.list_paginated(pagination, student_id, course_id, semester, department, status)

    async def list_all_for_export(
        self,
        student_id: str | None,
        course_id: str | None,
        semester: int | None,
        department: str | None,
        status: str | None,
    ) -> list[ResultInDB]:
        return await self.results.list_all_matching(student_id, course_id, semester, department, status)

    @staticmethod
    def _build_semester_report(
        student_id: str, student_name: str, roll_number: str, semester: int, results: list[ResultInDB]
    ) -> SemesterResultReport:
        total_credits = sum(r.credits for r in results)
        weighted_points = sum(r.grade_point * r.credits for r in results)
        sgpa = round(weighted_points / total_credits, 2) if total_credits > 0 else 0.0
        overall_status = "pass" if all(r.status == "pass" for r in results) else "fail"
        return SemesterResultReport(
            student_id=student_id,
            student_name=student_name,
            roll_number=roll_number,
            semester=semester,
            results=[ResultOut(**r.model_dump()) for r in results],
            total_credits=total_credits,
            sgpa=sgpa,
            overall_status=overall_status if results else "no_results",
        )

    async def semester_report(self, student_id: str, semester: int) -> SemesterResultReport:
        student = await self.students.get_by_id(student_id)
        if not student:
            raise NotFoundError("Student not found")
        results = await self.results.list_for_student_semester(student_id, semester)
        return self._build_semester_report(student_id, student.full_name, student.roll_number, semester, results)
