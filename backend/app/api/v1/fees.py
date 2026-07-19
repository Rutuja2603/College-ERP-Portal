"""
Admin-only Fees Management API routes.
"""
import io
from typing import Optional

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.core.exceptions import ValidationAppError
from app.models.common import MessageResponse, PaginatedResponse
from app.models.fee import (
    FeeCreateRequest,
    FeeOut,
    FeeType,
    FeeUpdateRequest,
    PaymentStatus,
    PendingFeesReport,
    RecordPaymentRequest,
)
from app.models.student import Department
from app.models.user import UserInDB
from app.services.fee_service import FeeService
from app.utils.excel_export import build_excel_report
from app.utils.pagination import PaginationParams
from app.utils.pdf_export import build_pdf_report, build_receipt_pdf

router = APIRouter(prefix="/admin/fees", tags=["Admin - Fees"])


def get_fee_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> FeeService:
    return FeeService(db)


def _export_headers_and_rows(fees) -> tuple[list[str], list[list[str]]]:
    headers = ["Roll No.", "Student", "Fee Type", "Semester", "Due", "Paid", "Balance", "Status", "Due Date"]
    rows = [
        [
            f.roll_number,
            f.student_name,
            f.fee_type.value,
            str(f.semester),
            f"{f.amount_due:.2f}",
            f"{f.amount_paid:.2f}",
            f"{f.amount_due - f.amount_paid:.2f}",
            f.status.value,
            f.due_date.isoformat(),
        ]
        for f in fees
    ]
    return headers, rows


@router.post("", response_model=FeeOut, summary="Add a fee due for a student")
async def add_fee(
    payload: FeeCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    fee = await service.add_fee(payload, actor_user_id=current_user.id)
    return FeeOut.from_db(fee)


@router.get("", response_model=PaginatedResponse[FeeOut], summary="List/filter fee records")
async def list_fees(
    student_id: Optional[str] = None,
    semester: Optional[int] = None,
    department: Optional[Department] = None,
    status: Optional[PaymentStatus] = None,
    fee_type: Optional[FeeType] = None,
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    fees, total = await service.list_fees(
        pagination,
        student_id,
        semester,
        department.value if department else None,
        status.value if status else None,
        fee_type.value if fee_type else None,
    )
    return PaginatedResponse(items=[FeeOut.from_db(f) for f in fees], meta=pagination.build_meta(total))


@router.get("/reports/pending", response_model=PendingFeesReport, summary="Pending fees report")
async def pending_fees_report(
    department: Optional[Department] = None,
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    return await service.pending_fees_report(department.value if department else None)


@router.get("/export/pdf", summary="Export the (filtered) fees list as PDF")
async def export_fees_pdf(
    student_id: Optional[str] = None,
    semester: Optional[int] = None,
    department: Optional[Department] = None,
    status: Optional[PaymentStatus] = None,
    fee_type: Optional[FeeType] = None,
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    fees = await service.list_all_for_export(
        student_id, semester, department.value if department else None, status.value if status else None,
        fee_type.value if fee_type else None,
    )
    headers, rows = _export_headers_and_rows(fees)
    pdf_bytes = build_pdf_report("Fees Report", headers, rows)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=fees.pdf"},
    )


@router.get("/export/excel", summary="Export the (filtered) fees list as Excel")
async def export_fees_excel(
    student_id: Optional[str] = None,
    semester: Optional[int] = None,
    department: Optional[Department] = None,
    status: Optional[PaymentStatus] = None,
    fee_type: Optional[FeeType] = None,
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    fees = await service.list_all_for_export(
        student_id, semester, department.value if department else None, status.value if status else None,
        fee_type.value if fee_type else None,
    )
    headers, rows = _export_headers_and_rows(fees)
    excel_bytes = build_excel_report("Fees", headers, rows)
    return StreamingResponse(
        io.BytesIO(excel_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=fees.xlsx"},
    )


@router.get("/{fee_id}/receipt/pdf", summary="Generate a receipt PDF for the latest payment on a fee")
async def receipt_pdf(
    fee_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    fee = await service.get_fee(fee_id)
    if not fee.receipt_number:
        raise ValidationAppError("No payment has been recorded for this fee yet - nothing to generate a receipt for")

    pdf_bytes = build_receipt_pdf(
        fee.receipt_number,
        fee.student_name,
        fee.roll_number,
        fee.fee_type.value,
        fee.semester,
        fee.amount_paid,
        fee.payment_method.value if fee.payment_method else "-",
        fee.transaction_id,
        fee.last_payment_date.isoformat() if fee.last_payment_date else "-",
        fee.amount_due - fee.amount_paid,
    )
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={fee.receipt_number}.pdf"},
    )


@router.put("/{fee_id}", response_model=FeeOut, summary="Edit a fee's due amount/date")
async def update_fee(
    fee_id: str,
    payload: FeeUpdateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    fee = await service.update_fee(fee_id, payload, actor_user_id=current_user.id)
    return FeeOut.from_db(fee)


@router.put("/{fee_id}/payment", response_model=FeeOut, summary="Record a payment against a fee")
async def record_payment(
    fee_id: str,
    payload: RecordPaymentRequest,
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    fee = await service.record_payment(fee_id, payload, actor_user_id=current_user.id)
    return FeeOut.from_db(fee)


@router.delete("/{fee_id}", response_model=MessageResponse, summary="Delete a fee record")
async def delete_fee(
    fee_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: FeeService = Depends(get_fee_service),
):
    await service.delete_fee(fee_id, actor_user_id=current_user.id)
    return MessageResponse(message="Fee record deleted successfully")
