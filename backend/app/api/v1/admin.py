"""
Admin-only API routes.

Dashboard summary aggregates counts and analytics from every module for
the admin dashboard's summary cards and charts.
"""
from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.user import UserInDB, UserRole
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.course_repository import CourseRepository
from app.repositories.faculty_repository import FacultyRepository
from app.repositories.fee_repository import FeeRepository
from app.repositories.student_repository import StudentRepository
from app.repositories.user_repository import UserRepository

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/dashboard/summary", summary="Admin dashboard summary + analytics")
async def dashboard_summary(
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    users_repo = UserRepository(db)
    students_repo = StudentRepository(db)
    faculty_repo = FacultyRepository(db)
    courses_repo = CourseRepository(db)
    fees_repo = FeeRepository(db)
    attendance_repo = AttendanceRepository(db)

    total_students = await students_repo.count_all()
    total_faculty = await faculty_repo.count_all()
    total_courses = await courses_repo.count_all()
    total_admins = await users_repo.count_by_role(UserRole.ADMIN)
    students_by_department = await students_repo.count_by_department()
    total_fee_collection = round(await fees_repo.total_collected(), 2)
    pending_fees_count = await fees_repo.count_pending()
    overall_attendance_percentage = await attendance_repo.overall_percentage()
    monthly_admissions = await students_repo.admissions_by_month(months=12)
    course_distribution = await courses_repo.enrollment_distribution(limit=8)
    revenue_analytics = await fees_repo.monthly_collection(months=6)

    return {
        "total_students": total_students,
        "total_faculty": total_faculty,
        "total_courses": total_courses,
        "total_admins": total_admins,
        "total_fee_collection": total_fee_collection,
        "pending_fees_count": pending_fees_count,
        "overall_attendance_percentage": overall_attendance_percentage,
        "students_by_department": [
            {"department": row["_id"], "count": row["count"]} for row in students_by_department
        ],
        "monthly_admissions": [
            {"month": row["_id"], "count": row["count"]} for row in monthly_admissions
        ],
        "course_distribution": [
            {"course_name": row["course_name"], "course_code": row["course_code"], "enrolled_count": row["enrolled_count"]}
            for row in course_distribution
        ],
        "revenue_analytics": [
            {"month": row["_id"], "total": round(row["total"], 2)} for row in revenue_analytics
        ],
        "note": (
            "'Pending Fees' is shown in place of 'Pending Assignments' - there's no "
            "Assignments/Submissions module in this build yet."
        ),
    }
