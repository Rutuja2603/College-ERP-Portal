"""
Admin-only Faculty Management API routes.
"""
import io
from typing import Optional

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.common import MessageResponse, PaginatedResponse
from app.models.faculty import (
    AssignCoursesRequest,
    AssignSubjectsRequest,
    Designation,
    FacultyCreateRequest,
    FacultyOut,
    FacultyStatus,
    FacultyUpdateRequest,
)
from app.models.student import Department
from app.models.user import UserInDB
from app.services.faculty_service import FacultyService
from app.utils.excel_export import build_excel_report
from app.utils.file_upload import save_image_upload
from app.utils.pagination import PaginationParams
from app.utils.pdf_export import build_pdf_report

router = APIRouter(prefix="/admin/faculty", tags=["Admin - Faculty"])


def get_faculty_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> FacultyService:
    return FacultyService(db)


def _export_headers_and_rows(faculty_list) -> tuple[list[str], list[list[str]]]:
    headers = ["Employee ID", "Full Name", "Email", "Department", "Designation", "Phone", "Status", "Joining Date"]
    rows = [
        [
            f.employee_id,
            f.full_name,
            f.email,
            f.department.value,
            f.designation.value,
            f.phone or "-",
            f.status.value,
            f.joining_date.isoformat(),
        ]
        for f in faculty_list
    ]
    return headers, rows


@router.post("", response_model=FacultyOut, summary="Add a new faculty member")
async def create_faculty(
    payload: FacultyCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    faculty = await service.create_faculty(payload, actor_user_id=current_user.id)
    return FacultyOut(**faculty.model_dump())


@router.get("", response_model=PaginatedResponse[FacultyOut], summary="List faculty (search/filter/paginate)")
async def list_faculty(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    designation: Optional[Designation] = None,
    status: Optional[FacultyStatus] = None,
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    faculty_list, total = await service.list_faculty(
        pagination,
        search,
        department.value if department else None,
        designation.value if designation else None,
        status.value if status else None,
    )
    return PaginatedResponse(
        items=[FacultyOut(**f.model_dump()) for f in faculty_list],
        meta=pagination.build_meta(total),
    )


@router.get("/export/pdf", summary="Export the (filtered) faculty list as PDF")
async def export_faculty_pdf(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    designation: Optional[Designation] = None,
    status: Optional[FacultyStatus] = None,
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    faculty_list = await service.list_all_for_export(
        search,
        department.value if department else None,
        designation.value if designation else None,
        status.value if status else None,
    )
    headers, rows = _export_headers_and_rows(faculty_list)
    pdf_bytes = build_pdf_report("Faculty List", headers, rows)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=faculty.pdf"},
    )


@router.get("/export/excel", summary="Export the (filtered) faculty list as Excel")
async def export_faculty_excel(
    search: Optional[str] = None,
    department: Optional[Department] = None,
    designation: Optional[Designation] = None,
    status: Optional[FacultyStatus] = None,
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    faculty_list = await service.list_all_for_export(
        search,
        department.value if department else None,
        designation.value if designation else None,
        status.value if status else None,
    )
    headers, rows = _export_headers_and_rows(faculty_list)
    excel_bytes = build_excel_report("Faculty", headers, rows)
    return StreamingResponse(
        io.BytesIO(excel_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=faculty.xlsx"},
    )


@router.get("/{faculty_id}", response_model=FacultyOut, summary="Get a single faculty member")
async def get_faculty(
    faculty_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    faculty = await service.get_faculty(faculty_id)
    return FacultyOut(**faculty.model_dump())


@router.put("/{faculty_id}", response_model=FacultyOut, summary="Update a faculty member")
async def update_faculty(
    faculty_id: str,
    payload: FacultyUpdateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    faculty = await service.update_faculty(faculty_id, payload, actor_user_id=current_user.id)
    return FacultyOut(**faculty.model_dump())


@router.delete("/{faculty_id}", response_model=MessageResponse, summary="Delete a faculty member")
async def delete_faculty(
    faculty_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    await service.delete_faculty(faculty_id, actor_user_id=current_user.id)
    return MessageResponse(message="Faculty member deleted successfully")


@router.post("/{faculty_id}/photo", response_model=FacultyOut, summary="Upload/replace a faculty member's photo")
async def upload_faculty_photo(
    faculty_id: str,
    file: UploadFile = File(...),
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    await service.get_faculty(faculty_id)
    photo_url = await save_image_upload(file, category="faculty", entity_id=faculty_id)
    faculty = await service.set_photo(faculty_id, photo_url, actor_user_id=current_user.id)
    return FacultyOut(**faculty.model_dump())


@router.put("/{faculty_id}/subjects", response_model=FacultyOut, summary="Assign subjects to a faculty member")
async def assign_subjects(
    faculty_id: str,
    payload: AssignSubjectsRequest,
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    faculty = await service.assign_subjects(faculty_id, payload.subjects, actor_user_id=current_user.id)
    return FacultyOut(**faculty.model_dump())


@router.put("/{faculty_id}/courses", response_model=FacultyOut, summary="Assign courses to a faculty member")
async def assign_courses(
    faculty_id: str,
    payload: AssignCoursesRequest,
    current_user: UserInDB = Depends(require_admin),
    service: FacultyService = Depends(get_faculty_service),
):
    faculty = await service.assign_courses(faculty_id, payload.courses, actor_user_id=current_user.id)
    return FacultyOut(**faculty.model_dump())
