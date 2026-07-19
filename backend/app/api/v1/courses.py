"""
Admin-only Course Management API routes.
"""
import io
from typing import Optional

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.common import MessageResponse, PaginatedResponse
from app.models.course import (
    AssignFacultyRequest,
    CourseCreateRequest,
    CourseOut,
    CourseStatus,
    CourseUpdateRequest,
    EnrollStudentsRequest,
)
from app.models.student import Department
from app.models.user import UserInDB
from app.services.course_service import CourseService
from app.utils.excel_export import build_excel_report
from app.utils.pagination import PaginationParams
from app.utils.pdf_export import build_pdf_report

router = APIRouter(prefix="/admin/courses", tags=["Admin - Courses"])


def get_course_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> CourseService:
    return CourseService(db)


def _export_headers_and_rows(courses) -> tuple[list[str], list[list[str]]]:
    headers = ["Course Code", "Course Name", "Department", "Semester", "Credits", "Faculty", "Enrolled", "Capacity", "Status"]
    rows = [
        [
            c.course_code,
            c.course_name,
            c.department.value,
            str(c.semester),
            str(c.credits),
            c.faculty_name or "Unassigned",
            str(len(c.enrolled_student_ids)),
            str(c.capacity),
            c.status.value,
        ]
        for c in courses
    ]
    return headers, rows


@router.post("", response_model=CourseOut, summary="Create a new course")
async def create_course(
    payload: CourseCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    course = await service.create_course(payload, actor_user_id=current_user.id)
    return CourseOut.from_db(course)


@router.get("", response_model=PaginatedResponse[CourseOut], summary="List courses (search/filter/paginate)")
async def list_courses(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    semester: Optional[int] = None,
    status: Optional[CourseStatus] = None,
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    courses, total = await service.list_courses(
        pagination,
        search,
        department.value if department else None,
        semester,
        status.value if status else None,
    )
    return PaginatedResponse(
        items=[CourseOut.from_db(c) for c in courses],
        meta=pagination.build_meta(total),
    )


@router.get("/export/pdf", summary="Export the (filtered) course list as PDF")
async def export_courses_pdf(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    semester: Optional[int] = None,
    status: Optional[CourseStatus] = None,
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    courses = await service.list_all_for_export(
        search, department.value if department else None, semester, status.value if status else None
    )
    headers, rows = _export_headers_and_rows(courses)
    pdf_bytes = build_pdf_report("Course List", headers, rows)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=courses.pdf"},
    )


@router.get("/export/excel", summary="Export the (filtered) course list as Excel")
async def export_courses_excel(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    semester: Optional[int] = None,
    status: Optional[CourseStatus] = None,
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    courses = await service.list_all_for_export(
        search, department.value if department else None, semester, status.value if status else None
    )
    headers, rows = _export_headers_and_rows(courses)
    excel_bytes = build_excel_report("Courses", headers, rows)
    return StreamingResponse(
        io.BytesIO(excel_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=courses.xlsx"},
    )


@router.get("/{course_id}", response_model=CourseOut, summary="Get a single course")
async def get_course(
    course_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    course = await service.get_course(course_id)
    return CourseOut.from_db(course)


@router.put("/{course_id}", response_model=CourseOut, summary="Update a course")
async def update_course(
    course_id: str,
    payload: CourseUpdateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    course = await service.update_course(course_id, payload, actor_user_id=current_user.id)
    return CourseOut.from_db(course)


@router.delete("/{course_id}", response_model=MessageResponse, summary="Delete a course")
async def delete_course(
    course_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    await service.delete_course(course_id, actor_user_id=current_user.id)
    return MessageResponse(message="Course deleted successfully")


@router.put("/{course_id}/faculty", response_model=CourseOut, summary="Assign (or unassign) faculty to a course")
async def assign_faculty(
    course_id: str,
    payload: AssignFacultyRequest,
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    course = await service.assign_faculty(course_id, payload.faculty_id, actor_user_id=current_user.id)
    return CourseOut.from_db(course)


@router.put("/{course_id}/students", response_model=CourseOut, summary="Set the enrolled students for a course")
async def enroll_students(
    course_id: str,
    payload: EnrollStudentsRequest,
    current_user: UserInDB = Depends(require_admin),
    service: CourseService = Depends(get_course_service),
):
    course = await service.enroll_students(course_id, payload.student_ids, actor_user_id=current_user.id)
    return CourseOut.from_db(course)
