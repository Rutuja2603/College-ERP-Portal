"""
Admin-only Results/Marks Management API routes.
"""
import io
from typing import Optional

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.common import MessageResponse, PaginatedResponse
from app.models.result import (
    ResultCreateRequest,
    ResultOut,
    ResultUpdateRequest,
    SemesterResultReport,
)
from app.models.student import Department
from app.models.user import UserInDB
from app.services.result_service import ResultService
from app.utils.excel_export import build_excel_report
from app.utils.pagination import PaginationParams
from app.utils.pdf_export import build_marksheet_pdf, build_pdf_report

router = APIRouter(prefix="/admin/results", tags=["Admin - Results"])


def get_result_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> ResultService:
    return ResultService(db)


def _export_headers_and_rows(results) -> tuple[list[str], list[list[str]]]:
    headers = ["Roll No.", "Student", "Course", "Semester", "Marks", "Grade", "Grade Point", "Status"]
    rows = [
        [
            r.roll_number,
            r.student_name,
            r.course_code,
            str(r.semester),
            f"{r.marks_obtained}/{r.max_marks}",
            r.grade.value,
            str(r.grade_point),
            r.status,
        ]
        for r in results
    ]
    return headers, rows


@router.post("", response_model=ResultOut, summary="Add marks for a student in a course")
async def add_result(
    payload: ResultCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: ResultService = Depends(get_result_service),
):
    result = await service.add_result(payload, actor_user_id=current_user.id)
    return ResultOut(**result.model_dump())


@router.get("", response_model=PaginatedResponse[ResultOut], summary="List/filter results")
async def list_results(
    student_id: Optional[str] = None,
    course_id: Optional[str] = None,
    semester: Optional[int] = None,
    department: Optional[Department] = None,
    status: Optional[str] = None,
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_admin),
    service: ResultService = Depends(get_result_service),
):
    results, total = await service.list_results(
        pagination, student_id, course_id, semester, department.value if department else None, status
    )
    return PaginatedResponse(
        items=[ResultOut(**r.model_dump()) for r in results],
        meta=pagination.build_meta(total),
    )


@router.get(
    "/semester-report",
    response_model=SemesterResultReport,
    summary="A student's semester-wise results with SGPA",
)
async def semester_report(
    student_id: str,
    semester: int,
    current_user: UserInDB = Depends(require_admin),
    service: ResultService = Depends(get_result_service),
):
    return await service.semester_report(student_id, semester)


@router.get(
    "/marksheet/{student_id}/{semester}/pdf",
    summary="Generate a downloadable marksheet PDF for a student's semester",
)
async def marksheet_pdf(
    student_id: str,
    semester: int,
    current_user: UserInDB = Depends(require_admin),
    service: ResultService = Depends(get_result_service),
):
    report = await service.semester_report(student_id, semester)
    rows = [
        [r.course_code, r.course_name, str(r.credits), f"{r.marks_obtained}/{r.max_marks}", r.grade.value, str(r.grade_point)]
        for r in report.results
    ]
    pdf_bytes = build_marksheet_pdf(
        report.student_name,
        report.roll_number,
        report.results[0].department.value if report.results else "-",
        semester,
        rows,
        report.total_credits,
        report.sgpa,
        report.overall_status,
    )
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=marksheet_sem{semester}.pdf"},
    )


@router.get("/export/pdf", summary="Export the (filtered) results list as PDF")
async def export_results_pdf(
    student_id: Optional[str] = None,
    course_id: Optional[str] = None,
    semester: Optional[int] = None,
    department: Optional[Department] = None,
    status: Optional[str] = None,
    current_user: UserInDB = Depends(require_admin),
    service: ResultService = Depends(get_result_service),
):
    results = await service.list_all_for_export(
        student_id, course_id, semester, department.value if department else None, status
    )
    headers, rows = _export_headers_and_rows(results)
    pdf_bytes = build_pdf_report("Results Report", headers, rows)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=results.pdf"},
    )


@router.get("/export/excel", summary="Export the (filtered) results list as Excel")
async def export_results_excel(
    student_id: Optional[str] = None,
    course_id: Optional[str] = None,
    semester: Optional[int] = None,
    department: Optional[Department] = None,
    status: Optional[str] = None,
    current_user: UserInDB = Depends(require_admin),
    service: ResultService = Depends(get_result_service),
):
    results = await service.list_all_for_export(
        student_id, course_id, semester, department.value if department else None, status
    )
    headers, rows = _export_headers_and_rows(results)
    excel_bytes = build_excel_report("Results", headers, rows)
    return StreamingResponse(
        io.BytesIO(excel_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=results.xlsx"},
    )


@router.put("/{result_id}", response_model=ResultOut, summary="Edit a result's marks")
async def update_result(
    result_id: str,
    payload: ResultUpdateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: ResultService = Depends(get_result_service),
):
    result = await service.update_result(result_id, payload, actor_user_id=current_user.id)
    return ResultOut(**result.model_dump())


@router.delete("/{result_id}", response_model=MessageResponse, summary="Delete a result")
async def delete_result(
    result_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: ResultService = Depends(get_result_service),
):
    await service.delete_result(result_id, actor_user_id=current_user.id)
    return MessageResponse(message="Result deleted successfully")
