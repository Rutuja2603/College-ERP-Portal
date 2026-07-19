"""
Fees business logic: adding a fee due, recording a payment (which derives
status and generates a receipt number), deletion, and the pending-fees
report used for collections follow-up.
"""
import logging
import secrets
from datetime import date, datetime, timezone

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.fee import (
    FeeCreateRequest,
    FeeInDB,
    FeeUpdateRequest,
    PendingFeesReport,
    PendingFeesRow,
    RecordPaymentRequest,
    calculate_status,
)
from app.repositories.audit_log_repository import AuditLogRepository
from app.repositories.fee_repository import FeeRepository
from app.repositories.student_repository import StudentRepository
from app.utils.pagination import PaginationParams

logger = logging.getLogger(__name__)


def _generate_receipt_number() -> str:
    return f"RCPT-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{secrets.token_hex(3).upper()}"


class FeeService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.fees = FeeRepository(db)
        self.students = StudentRepository(db)
        self.audit = AuditLogRepository(db)

    async def add_fee(self, payload: FeeCreateRequest, actor_user_id: str) -> FeeInDB:
        student = await self.students.get_by_id(payload.student_id)
        if not student:
            raise NotFoundError("Student not found")

        today = date.today()
        status = calculate_status(payload.amount_due, 0, payload.due_date, today)

        fee = await self.fees.create(
            {
                "student_id": student.id,
                "student_name": student.full_name,
                "roll_number": student.roll_number,
                "department": student.department.value,
                "semester": payload.semester,
                "fee_type": payload.fee_type.value,
                "amount_due": payload.amount_due,
                "amount_paid": 0,
                "due_date": payload.due_date,
                "status": status.value,
                "entered_by": actor_user_id,
            }
        )
        await self.audit.record(
            action="create",
            entity_type="fee",
            entity_id=fee.id,
            performed_by=actor_user_id,
            details={"student": student.roll_number, "fee_type": payload.fee_type.value, "amount_due": payload.amount_due},
        )
        logger.info("Fee added: %s / %s / %.2f", student.roll_number, payload.fee_type.value, payload.amount_due)
        return fee

    async def get_fee(self, fee_id: str) -> FeeInDB:
        fee = await self.fees.get_by_id(fee_id)
        if not fee:
            raise NotFoundError("Fee record not found")
        return fee

    async def update_fee(self, fee_id: str, payload: FeeUpdateRequest, actor_user_id: str) -> FeeInDB:
        existing = await self.get_fee(fee_id)
        updates = payload.model_dump(exclude_unset=True, exclude_none=True)
        if not updates:
            return existing

        new_amount_due = updates.get("amount_due", existing.amount_due)
        new_due_date = updates.get("due_date", existing.due_date)
        if new_amount_due < existing.amount_paid:
            raise ValidationAppError(
                f"Cannot set amount due below what's already been paid ({existing.amount_paid})"
            )
        updates["status"] = calculate_status(new_amount_due, existing.amount_paid, new_due_date, date.today()).value

        fee = await self.fees.update(fee_id, updates)
        await self.audit.record(
            action="update", entity_type="fee", entity_id=fee_id, performed_by=actor_user_id, details=updates
        )
        return fee

    async def record_payment(self, fee_id: str, payload: RecordPaymentRequest, actor_user_id: str) -> FeeInDB:
        existing = await self.get_fee(fee_id)
        new_amount_paid = existing.amount_paid + payload.amount_paid
        if new_amount_paid > existing.amount_due:
            raise ValidationAppError(
                f"Payment of {payload.amount_paid} would exceed the remaining balance "
                f"({existing.amount_due - existing.amount_paid})"
            )

        status = calculate_status(existing.amount_due, new_amount_paid, existing.due_date, date.today())
        updates = {
            "amount_paid": new_amount_paid,
            "status": status.value,
            "payment_method": payload.payment_method.value,
            "transaction_id": payload.transaction_id,
            "last_payment_date": (payload.payment_date or date.today()),
        }
        if not existing.receipt_number:
            updates["receipt_number"] = _generate_receipt_number()

        fee = await self.fees.update(fee_id, updates)
        await self.audit.record(
            action="update",
            entity_type="fee",
            entity_id=fee_id,
            performed_by=actor_user_id,
            details={"payment_recorded": payload.amount_paid, "new_status": status.value},
        )
        logger.info("Payment recorded for fee %s: +%.2f -> status=%s", fee_id, payload.amount_paid, status.value)
        return fee

    async def delete_fee(self, fee_id: str, actor_user_id: str) -> None:
        existing = await self.get_fee(fee_id)
        await self.fees.delete(fee_id)
        await self.audit.record(
            action="delete",
            entity_type="fee",
            entity_id=fee_id,
            performed_by=actor_user_id,
            details={"student": existing.roll_number, "fee_type": existing.fee_type.value},
        )
        logger.info("Fee deleted: %s", fee_id)

    async def list_fees(
        self,
        pagination: PaginationParams,
        student_id: str | None,
        semester: int | None,
        department: str | None,
        status: str | None,
        fee_type: str | None,
    ):
        return await self.fees.list_paginated(pagination, student_id, semester, department, status, fee_type)

    async def list_all_for_export(
        self,
        student_id: str | None,
        semester: int | None,
        department: str | None,
        status: str | None,
        fee_type: str | None,
    ) -> list[FeeInDB]:
        return await self.fees.list_all_matching(student_id, semester, department, status, fee_type)

    async def student_fee_summary(self, student_id: str):
        fees = await self.fees.list_for_student(student_id)
        total_due = round(sum(f.amount_due for f in fees), 2)
        total_paid = round(sum(f.amount_paid for f in fees), 2)
        return {
            "total_due": total_due,
            "total_paid": total_paid,
            "total_balance": round(total_due - total_paid, 2),
            "fees": fees,
        }

    async def pending_fees_report(self, department: str | None = None) -> PendingFeesReport:
        rows = await self.fees.pending_fees_rows(department)
        report_rows = [
            PendingFeesRow(
                student_id=row["_id"],
                student_name=row["student_name"],
                roll_number=row["roll_number"],
                department=row["department"],
                total_due=round(row["total_due"], 2),
                total_paid=round(row["total_paid"], 2),
                total_balance=round(row["total_due"] - row["total_paid"], 2),
                overdue_count=row["overdue_count"],
            )
            for row in rows
        ]
        grand_total = round(sum(r.total_balance for r in report_rows), 2)
        return PendingFeesReport(rows=report_rows, grand_total_balance=grand_total)

    async def total_collected(self) -> float:
        return round(await self.fees.total_collected(), 2)
