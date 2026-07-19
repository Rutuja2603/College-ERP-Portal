"""
Admin-only Attendance Management API routes.
"""
import io
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.attendance import (
    AttendanceOut,
    MarkAttendanceRequest,
    MonthlyAttendanceReport,
    UpdateAttendanceRequest,
)
from app.models.common import PaginatedResponse
from app.models.student import Department
from app.models.user import UserInDB
from app.services.attendance_service import AttendanceService
from app.utils.excel_export import build_excel_report
from app.utils.pagination import PaginationParams
from app.utils.pdf_export import build_pdf_report

router = APIRouter(prefix="/admin/attendance", tags=["Admin - Attendance"])


def get_attendance_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> AttendanceService:
    return AttendanceService(db)


def _export_headers_and_rows(records) -> tuple[list[str], list[list[str]]]:
    headers = ["Date", "Student", "Roll No.", "Course", "Department", "Status"]
    rows = [
        [
            r.date.isoformat(),
            r.student_name,
            r.roll_number,
            r.course_code,
            r.department.value,
            r.status.value,
        ]
        for r in records
    ]
    return headers, rows


@router.post("/mark", response_model=list[AttendanceOut], summary="Mark attendance for a course on a date")
async def mark_attendance(
    payload: MarkAttendanceRequest,
    current_user: UserInDB = Depends(require_admin),
    service: AttendanceService = Depends(get_attendance_service),
):
    records = await service.mark_attendance(payload, actor_user_id=current_user.id)
    return [AttendanceOut(**r.model_dump()) for r in records]


@router.get(
    "/course/{course_id}/date/{on_date}",
    response_model=list[AttendanceOut],
    summary="Get existing attendance for a course on a specific date (for editing)",
)
async def get_for_course_date(
    course_id: str,
    on_date: date,
    current_user: UserInDB = Depends(require_admin),
    service: AttendanceService = Depends(get_attendance_service),
):
    records = await service.get_for_course_date(course_id, on_date)
    return [AttendanceOut(**r.model_dump()) for r in records]


@router.get("", response_model=PaginatedResponse[AttendanceOut], summary="List/filter attendance records")
async def list_attendance(
    course_id: Optional[str] = None,
    student_id: Optional[str] = None,
    department: Optional[Department] = None,
    from_date: Optional[date] = Query(default=None),
    to_date: Optional[date] = Query(default=None),
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_admin),
    service: AttendanceService = Depends(get_attendance_service),
):
    records, total = await service.list_attendance(
        pagination, course_id, student_id, department.value if department else None, from_date, to_date
    )
    return PaginatedResponse(
        items=[AttendanceOut(**r.model_dump()) for r in records],
        meta=pagination.build_meta(total),
    )


@router.get("/reports/monthly", response_model=MonthlyAttendanceReport, summary="Monthly attendance report for a course")
async def monthly_report(
    course_id: str,
    year: int,
    month: int,
    current_user: UserInDB = Depends(require_admin),
    service: AttendanceService = Depends(get_attendance_service),
):
    return await service.monthly_report(course_id, year, month)


@router.get("/export/pdf", summary="Export the (filtered) attendance list as PDF")
async def export_attendance_pdf(
    course_id: Optional[str] = None,
    student_id: Optional[str] = None,
    department: Optional[Department] = None,
    from_date: Optional[date] = Query(default=None),
    to_date: Optional[date] = Query(default=None),
    current_user: UserInDB = Depends(require_admin),
    service: AttendanceService = Depends(get_attendance_service),
):
    records = await service.list_all_for_export(
        course_id, student_id, department.value if department else None, from_date, to_date
    )
    headers, rows = _export_headers_and_rows(records)
    pdf_bytes = build_pdf_report("Attendance Report", headers, rows)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=attendance.pdf"},
    )


@router.get("/export/excel", summary="Export the (filtered) attendance list as Excel")
async def export_attendance_excel(
    course_id: Optional[str] = None,
    student_id: Optional[str] = None,
    department: Optional[Department] = None,
    from_date: Optional[date] = Query(default=None),
    to_date: Optional[date] = Query(default=None),
    current_user: UserInDB = Depends(require_admin),
    service: AttendanceService = Depends(get_attendance_service),
):
    records = await service.list_all_for_export(
        course_id, student_id, department.value if department else None, from_date, to_date
    )
    headers, rows = _export_headers_and_rows(records)
    excel_bytes = build_excel_report("Attendance", headers, rows)
    return StreamingResponse(
        io.BytesIO(excel_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=attendance.xlsx"},
    )


@router.put("/{attendance_id}", response_model=AttendanceOut, summary="Correct a single attendance record")
async def update_attendance(
    attendance_id: str,
    payload: UpdateAttendanceRequest,
    current_user: UserInDB = Depends(require_admin),
    service: AttendanceService = Depends(get_attendance_service),
):
    record = await service.update_record(attendance_id, payload.status.value, actor_user_id=current_user.id)
    return AttendanceOut(**record.model_dump())
