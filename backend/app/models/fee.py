"""
Pydantic models for the `fees` collection.

One document = one fee due for one student (e.g. "Tuition Fee, Semester 3").
Payment status and receipt number are derived/managed by the service layer
as payments are recorded - never set directly by the client.
"""
from datetime import date, datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field

from app.models.student import Department


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class FeeType(str, Enum):
    TUITION = "Tuition"
    HOSTEL = "Hostel"
    LIBRARY = "Library"
    EXAMINATION = "Examination"
    TRANSPORT = "Transport"
    OTHER = "Other"


class PaymentMethod(str, Enum):
    CASH = "cash"
    ONLINE = "online"
    CHEQUE = "cheque"
    BANK_TRANSFER = "bank_transfer"


class PaymentStatus(str, Enum):
    PENDING = "pending"
    PARTIAL = "partial"
    PAID = "paid"
    OVERDUE = "overdue"


def calculate_status(amount_due: float, amount_paid: float, due_date: date, today: date) -> PaymentStatus:
    if amount_paid >= amount_due:
        return PaymentStatus.PAID
    if amount_paid > 0:
        return PaymentStatus.PARTIAL
    if due_date < today:
        return PaymentStatus.OVERDUE
    return PaymentStatus.PENDING


# --------------------------------------------------------------------------
# Persistence model
# --------------------------------------------------------------------------
class FeeInDB(BaseModel):
    id: str = Field(alias="_id")
    student_id: str
    student_name: str
    roll_number: str
    department: Department
    semester: int
    fee_type: FeeType
    amount_due: float
    amount_paid: float = 0
    due_date: date
    status: PaymentStatus = PaymentStatus.PENDING
    payment_method: Optional[PaymentMethod] = None
    transaction_id: Optional[str] = None
    receipt_number: Optional[str] = None
    last_payment_date: Optional[date] = None
    entered_by: str
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    model_config = {"populate_by_name": True}


# --------------------------------------------------------------------------
# Request payloads
# --------------------------------------------------------------------------
class FeeCreateRequest(BaseModel):
    student_id: str
    fee_type: FeeType
    semester: int = Field(ge=1, le=12)
    amount_due: float = Field(gt=0)
    due_date: date


class RecordPaymentRequest(BaseModel):
    amount_paid: float = Field(gt=0)
    payment_method: PaymentMethod
    transaction_id: Optional[str] = Field(default=None, max_length=100)
    payment_date: Optional[date] = None


class FeeUpdateRequest(BaseModel):
    amount_due: Optional[float] = Field(default=None, gt=0)
    due_date: Optional[date] = None


# --------------------------------------------------------------------------
# Response payloads
# --------------------------------------------------------------------------
class FeeOut(BaseModel):
    id: str
    student_id: str
    student_name: str
    roll_number: str
    department: Department
    semester: int
    fee_type: FeeType
    amount_due: float
    amount_paid: float
    balance: float
    due_date: date
    status: PaymentStatus
    payment_method: Optional[PaymentMethod] = None
    transaction_id: Optional[str] = None
    receipt_number: Optional[str] = None
    last_payment_date: Optional[date] = None
    entered_by: str
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_db(cls, fee: FeeInDB) -> "FeeOut":
        data = fee.model_dump()
        return cls(**data, balance=round(fee.amount_due - fee.amount_paid, 2))


class StudentFeeSummary(BaseModel):
    total_due: float
    total_paid: float
    total_balance: float
    fees: list[FeeOut]


class PendingFeesRow(BaseModel):
    student_id: str
    student_name: str
    roll_number: str
    department: Department
    total_due: float
    total_paid: float
    total_balance: float
    overdue_count: int


class PendingFeesReport(BaseModel):
    rows: list[PendingFeesRow]
    grand_total_balance: float
