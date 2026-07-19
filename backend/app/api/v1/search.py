"""
Global search - a single endpoint the top-nav search bar calls to look
across Students, Faculty, and Courses at once, so the admin doesn't need
to know which page to go to first.
"""
from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.user import UserInDB
from app.repositories.course_repository import CourseRepository
from app.repositories.faculty_repository import FacultyRepository
from app.repositories.student_repository import StudentRepository

router = APIRouter(prefix="/admin/search", tags=["Admin - Search"])

RESULT_LIMIT_PER_TYPE = 5


class _FakePagination:
    """Minimal stand-in for PaginationParams - global search only ever
    needs "give me the first N matches", not full pagination."""

    def __init__(self, page_size: int):
        self.page = 1
        self.page_size = page_size
        self.sort_by = "created_at"
        self.sort_order = "desc"

    @property
    def skip(self) -> int:
        return 0

    @property
    def mongo_sort_direction(self) -> int:
        return -1


@router.get("", summary="Search across students, faculty, and courses")
async def global_search(
    q: str,
    current_user: UserInDB = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    if len(q.strip()) < 2:
        return {"students": [], "faculty": [], "courses": []}

    students_repo = StudentRepository(db)
    faculty_repo = FacultyRepository(db)
    courses_repo = CourseRepository(db)

    students, _ = await students_repo.list_paginated(_FakePagination(RESULT_LIMIT_PER_TYPE), search=q)
    faculty, _ = await faculty_repo.list_paginated(_FakePagination(RESULT_LIMIT_PER_TYPE), search=q)
    all_courses = await courses_repo.list_all_matching(search=q)
    courses = all_courses[:RESULT_LIMIT_PER_TYPE]

    return {
        "students": [
            {"id": s.id, "label": s.full_name, "sublabel": f"{s.roll_number} · {s.department.value}", "link": f"/admin/students/{s.id}/edit"}
            for s in students
        ],
        "faculty": [
            {"id": f.id, "label": f.full_name, "sublabel": f"{f.employee_id} · {f.department.value}", "link": f"/admin/faculty/{f.id}/edit"}
            for f in faculty
        ],
        "courses": [
            {"id": c.id, "label": c.course_name, "sublabel": c.course_code, "link": f"/admin/courses/{c.id}/edit"}
            for c in courses
        ],
    }
