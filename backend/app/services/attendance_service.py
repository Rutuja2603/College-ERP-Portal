"""
Attendance business logic: marking (bulk upsert per course+date), viewing/
filtering, single-record correction, and monthly per-student reports.
"""
import logging
from datetime import date

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.attendance import (
    AttendanceInDB,
    MarkAttendanceRequest,
    MonthlyAttendanceReport,
    StudentAttendanceSummary,
)
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.course_repository import CourseRepository
from app.repositories.student_repository import StudentRepository
from app.utils.pagination import PaginationParams

logger = logging.getLogger(__name__)


class AttendanceService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.attendance = AttendanceRepository(db)
        self.courses = CourseRepository(db)
        self.students = StudentRepository(db)
        self.audit = AuditLogRepository(db)

    async def mark_attendance(
        self, payload: MarkAttendanceRequest, actor_user_id: str
    ) -> list[AttendanceInDB]:
        course = await self.courses.get_by_id(payload.course_id)
        if not course:
            raise NotFoundError("Course not found")

        enrolled_set = set(course.enrolled_student_ids)
        for record in payload.records:
            if record.student_id not in enrolled_set:
                raise ValidationAppError(
                    f"Student {record.student_id} is not enrolled in this course"
                )

        for record in payload.records:
            student = await self.students.get_by_id(record.student_id)
            if not student:
                raise NotFoundError(f"Student not found: {record.student_id}")

            await self.attendance.upsert_one(
                {
                    "course_id": course.id,
                    "course_code": course.course_code,
                    "course_name": course.course_name,
                    "student_id": student.id,
                    "student_name": student.full_name,
                    "roll_number": student.roll_number,
                    "department": student.department.value,
                    "date": payload.date,
                    "status": record.status.value,
                    "marked_by": actor_user_id,
                }
            )

        await self.audit.record(
            action="update",
            entity_type="attendance",
            entity_id=f"{course.id}:{payload.date.isoformat()}",
            performed_by=actor_user_id,
            details={"course_code": course.course_code, "date": payload.date.isoformat(), "count": len(payload.records)},
        )
        logger.info(
            "Attendance marked for course %s on %s (%d students)",
            course.course_code,
            payload.date,
            len(payload.records),
        )
        return await self.attendance.list_for_course_date(course.id, payload.date)

    async def get_for_course_date(self, course_id: str, on_date: date) -> list[AttendanceInDB]:
        course = await self.courses.get_by_id(course_id)
        if not course:
            raise NotFoundError("Course not found")
        return await self.attendance.list_for_course_date(course_id, on_date)

    async def update_record(self, attendance_id: str, status: str, actor_user_id: str) -> AttendanceInDB:
        existing = await self.attendance.get_by_id(attendance_id)
        if not existing:
            raise NotFoundError("Attendance record not found")

        updated = await self.attendance.update_status(attendance_id, status)
        await self.audit.record(
            action="update",
            entity_type="attendance",
            entity_id=attendance_id,
            performed_by=actor_user_id,
            details={"status": status},
        )
        return updated

    async def list_attendance(
        self,
        pagination: PaginationParams,
        course_id: str | None,
        student_id: str | None,
        department: str | None,
        from_date: date | None,
        to_date: date | None,
    ):
        return await self.attendance.list_paginated(
            pagination, course_id, student_id, department, from_date, to_date
        )

    async def list_all_for_export(
        self,
        course_id: str | None,
        student_id: str | None,
        department: str | None,
        from_date: date | None,
        to_date: date | None,
    ) -> list[AttendanceInDB]:
        return await self.attendance.list_all_matching(course_id, student_id, department, from_date, to_date)

    async def monthly_report(self, course_id: str, year: int, month: int) -> MonthlyAttendanceReport:
        course = await self.courses.get_by_id(course_id)
        if not course:
            raise NotFoundError("Course not found")
        if not (1 <= month <= 12):
            raise ValidationAppError("Month must be between 1 and 12")

        rows = await self.attendance.monthly_report_rows(course_id, year, month)
        students = []
        for row in rows:
            total = row["total_days"]
            present = row["present_days"]
            pct = round((present / total) * 100, 1) if total > 0 else 0.0
            students.append(
                StudentAttendanceSummary(
                    student_id=row["_id"],
                    student_name=row["student_name"],
                    roll_number=row["roll_number"],
                    total_days=total,
                    present_days=present,
                    absent_days=row["absent_days"],
                    late_days=row["late_days"],
                    excused_days=row["excused_days"],
                    attendance_percentage=pct,
                )
            )
        return MonthlyAttendanceReport(
            course_id=course.id, course_name=course.course_name, year=year, month=month, students=students
        )

    async def student_attendance_summary(self, student_id: str, course_id: str | None = None) -> dict:
        row = await self.attendance.student_summary(student_id, course_id)
        row.pop("_id", None)
        total = row["total_days"]
        present = row["present_days"]
        pct = round((present / total) * 100, 1) if total > 0 else 0.0
        return {**row, "attendance_percentage": pct}
