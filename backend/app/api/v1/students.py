"""
Admin-only Student Management API routes.
"""
from typing import Optional

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import StreamingResponse
import io

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.common import MessageResponse, PaginatedResponse
from app.models.student import (
    Department,
    StudentCreateRequest,
    StudentCreateResponse,
    StudentOut,
    StudentStatus,
    StudentUpdateRequest,
)
from app.models.user import UserInDB
from app.services.student_service import StudentService
from app.utils.excel_export import build_excel_report
from app.utils.file_upload import save_image_upload
from app.utils.pagination import PaginationParams
from app.utils.pdf_export import build_pdf_report

router = APIRouter(prefix="/admin/students", tags=["Admin - Students"])


def get_student_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> StudentService:
    return StudentService(db)


def _export_headers_and_rows(students) -> tuple[list[str], list[list[str]]]:
    headers = [
        "Roll Number",
        "Full Name",
        "Email",
        "Department",
        "Semester",
        "Phone",
        "Status",
        "Admission Date",
    ]
    rows = [
        [
            s.roll_number,
            s.full_name,
            s.email,
            s.department.value,
            str(s.semester),
            s.phone or "-",
            s.status.value,
            s.admission_date.isoformat(),
        ]
        for s in students
    ]
    return headers, rows


@router.post("", response_model=StudentCreateResponse, summary="Add a new student")
async def create_student(
    payload: StudentCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: StudentService = Depends(get_student_service),
):
    student, dev_temp_password, dev_verification_url = await service.create_student(
        payload, actor_user_id=current_user.id
    )
    return StudentCreateResponse(
        student=StudentOut(**student.model_dump()),
        dev_temp_password=dev_temp_password,
        dev_verification_url=dev_verification_url,
    )


@router.get("", response_model=PaginatedResponse[StudentOut], summary="List students (search/filter/paginate)")
async def list_students(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    semester: Optional[int] = None,
    status: Optional[StudentStatus] = None,
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_admin),
    service: StudentService = Depends(get_student_service),
):
    students, total = await service.list_students(
        pagination,
        search,
        department.value if department else None,
        semester,
        status.value if status else None,
    )
    return PaginatedResponse(
        items=[StudentOut(**s.model_dump()) for s in students],
        meta=pagination.build_meta(total),
    )


@router.get("/export/pdf", summary="Export the (filtered) student list as PDF")
async def export_students_pdf(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    semester: Optional[int] = None,
    status: Optional[StudentStatus] = None,
    current_user: UserInDB = Depends(require_admin),
    service: StudentService = Depends(get_student_service),
):
    students = await service.list_all_for_export(
        search, department.value if department else None, semester, status.value if status else None
    )
    headers, rows = _export_headers_and_rows(students)
    pdf_bytes = build_pdf_report("Student List", headers, rows)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=students.pdf"},
    )


@router.get("/export/excel", summary="Export the (filtered) student list as Excel")
async def export_students_excel(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    semester: Optional[int] = None,
    status: Optional[StudentStatus] = None,
    current_user: UserInDB = Depends(require_admin),
    service: StudentService = Depends(get_student_service),
):
    students = await service.list_all_for_export(
        search, department.value if department else None, semester, status.value if status else None
    )
    headers, rows = _export_headers_and_rows(students)
    excel_bytes = build_excel_report("Students", headers, rows)
    return StreamingResponse(
        io.BytesIO(excel_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=students.xlsx"},
    )


@router.get("/{student_id}", response_model=StudentOut, summary="Get a single student")
async def get_student(
    student_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: StudentService = Depends(get_student_service),
):
    student = await service.get_student(student_id)
    return StudentOut(**student.model_dump())


@router.put("/{student_id}", response_model=StudentOut, summary="Update a student")
async def update_student(
    student_id: str,
    payload: StudentUpdateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: StudentService = Depends(get_student_service),
):
    student = await service.update_student(student_id, payload, actor_user_id=current_user.id)
    return StudentOut(**student.model_dump())


@router.delete("/{student_id}", response_model=MessageResponse, summary="Delete a student")
async def delete_student(
    student_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: StudentService = Depends(get_student_service),
):
    await service.delete_student(student_id, actor_user_id=current_user.id)
    return MessageResponse(message="Student deleted successfully")


@router.post("/{student_id}/photo", response_model=StudentOut, summary="Upload/replace a student's photo")
async def upload_student_photo(
    student_id: str,
    file: UploadFile = File(...),
    current_user: UserInDB = Depends(require_admin),
    service: StudentService = Depends(get_student_service),
):
    await service.get_student(student_id)  # 404s early if the student doesn't exist
    photo_url = await save_image_upload(file, category="students", entity_id=student_id)
    student = await service.set_photo(student_id, photo_url, actor_user_id=current_user.id)
    return StudentOut(**student.model_dump())
