"""
Student-only API routes.

The student's own dashboard/profile is looked up via their linked Student
profile record (not just the bare User account), so it can surface
academic details plus live attendance/course stats.
"""
from typing import Optional

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase
import io

from app.api.deps import get_db, require_student
from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.assignment import StudentAssignmentOut
from app.models.attendance import AttendanceOut
from app.models.common import MessageResponse, PaginatedResponse
from app.models.notification import StudentNotificationOut
from app.models.result import SemesterResultReport
from app.models.student import StudentOut
from app.models.user import UserInDB
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.course_repository import CourseRepository
from app.repositories.student_repository import StudentRepository
from app.services.assignment_service import AssignmentService
from app.utils.file_upload import save_document_upload
from app.services.attendance_service import AttendanceService
from app.services.fee_service import FeeService
from app.services.notification_service import NotificationService
from app.services.result_service import ResultService
from app.utils.pagination import PaginationParams
from app.utils.pdf_export import build_marksheet_pdf, build_receipt_pdf

router = APIRouter(prefix="/student", tags=["Student"])


async def _get_own_student_profile(current_user: UserInDB, db: AsyncIOMotorDatabase):
    student = await StudentRepository(db).get_by_user_id(current_user.id)
    if not student:
        raise NotFoundError("No student profile is linked to this account")
    return student


@router.get("/dashboard/summary", response_model=StudentOut, summary="Student dashboard - own profile")
async def dashboard_summary(
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    return StudentOut(**student.model_dump())


@router.get("/attendance/summary", summary="Student's own overall attendance percentage")
async def attendance_summary(
    course_id: Optional[str] = None,
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    service = AttendanceService(db)
    return await service.student_attendance_summary(student.id, course_id)


@router.get(
    "/attendance",
    response_model=PaginatedResponse[AttendanceOut],
    summary="Student's own detailed attendance history",
)
async def my_attendance(
    course_id: Optional[str] = None,
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    repo = AttendanceRepository(db)
    records, total = await repo.list_paginated(pagination, course_id=course_id, student_id=student.id)
    return PaginatedResponse(
        items=[AttendanceOut(**r.model_dump()) for r in records],
        meta=pagination.build_meta(total),
    )


@router.get(
    "/results",
    response_model=SemesterResultReport,
    summary="Student's own results for a given semester, with SGPA",
)
async def my_results(
    semester: int,
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    service = ResultService(db)
    return await service.semester_report(student.id, semester)


@router.get("/results/marksheet/{semester}/pdf", summary="Download the student's own marksheet PDF")
async def my_marksheet_pdf(
    semester: int,
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    service = ResultService(db)
    report = await service.semester_report(student.id, semester)
    rows = [
        [r.course_code, r.course_name, str(r.credits), f"{r.marks_obtained}/{r.max_marks}", r.grade.value, str(r.grade_point)]
        for r in report.results
    ]
    pdf_bytes = build_marksheet_pdf(
        report.student_name,
        report.roll_number,
        student.department.value,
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


@router.get("/fees", summary="Student's own fee summary and records")
async def my_fees(
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    service = FeeService(db)
    summary = await service.student_fee_summary(student.id)
    from app.models.fee import FeeOut

    return {
        "total_due": summary["total_due"],
        "total_paid": summary["total_paid"],
        "total_balance": summary["total_balance"],
        "fees": [FeeOut.from_db(f) for f in summary["fees"]],
    }


@router.get("/fees/{fee_id}/receipt/pdf", summary="Download the student's own receipt for a fee")
async def my_receipt_pdf(
    fee_id: str,
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    service = FeeService(db)
    fee = await service.get_fee(fee_id)
    if fee.student_id != student.id:
        raise NotFoundError("Fee record not found")
    if not fee.receipt_number:
        raise ValidationAppError("No payment has been recorded for this fee yet")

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


@router.get(
    "/notifications",
    response_model=PaginatedResponse[StudentNotificationOut],
    summary="Notifications targeted to the current student",
)
async def my_notifications(
    pagination: PaginationParams = Depends(PaginationParams),
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    service = NotificationService(db)
    items, total = await service.list_for_student(
        pagination, student.id, student.department.value, student.semester
    )
    return PaginatedResponse(items=items, meta=pagination.build_meta(total))


@router.get("/notifications/unread-count", summary="Count of unread notifications for the current student")
async def my_unread_count(
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    service = NotificationService(db)
    count = await service.unread_count(student.id, student.department.value, student.semester)
    return {"unread_count": count}


@router.put("/notifications/{notification_id}/read", response_model=MessageResponse, summary="Mark a notification as read")
async def mark_notification_read(
    notification_id: str,
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    service = NotificationService(db)
    await service.mark_read(notification_id, student.id)
    return MessageResponse(message="Marked as read")


@router.get("/courses", summary="Courses the current student is enrolled in")
async def my_courses(
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    courses_repo = CourseRepository(db)
    # A student is enrolled if their ID appears in the course's roster - check
    # every course rather than pre-filtering by department, since a student
    # could in principle be enrolled in a cross-department elective.
    all_courses = await courses_repo.list_all_matching()
    enrolled = [c for c in all_courses if student.id in c.enrolled_student_ids]
    return [
        {
            "id": c.id,
            "course_code": c.course_code,
            "course_name": c.course_name,
            "credits": c.credits,
            "semester": c.semester,
            "faculty_name": c.faculty_name,
        }
        for c in enrolled
    ]


@router.get(
    "/assignments",
    response_model=list[StudentAssignmentOut],
    summary="Assignments for the current student's enrolled courses",
)
async def my_assignments(
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    courses_repo = CourseRepository(db)
    all_courses = await courses_repo.list_all_matching()
    enrolled_course_ids = [c.id for c in all_courses if student.id in c.enrolled_student_ids]

    service = AssignmentService(db)
    assignments, submissions_map = await service.list_for_student(student.id, enrolled_course_ids)

    results = []
    for a in assignments:
        submission = submissions_map.get(a.id)
        results.append(
            StudentAssignmentOut(
                **a.model_dump(),
                submission_id=submission.id if submission else None,
                submission_status=submission.status if submission else None,
                marks_obtained=submission.marks_obtained if submission else None,
            )
        )
    return results


@router.post(
    "/assignments/{assignment_id}/submit",
    summary="Submit a file for an assignment",
)
async def submit_assignment(
    assignment_id: str,
    file: UploadFile = File(...),
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    student = await _get_own_student_profile(current_user, db)
    file_url, original_filename = await save_document_upload(file, category="assignments", entity_id=assignment_id)

    service = AssignmentService(db)
    submission = await service.submit_assignment(assignment_id, student.id, file_url, original_filename)
    return submission.model_dump()


@router.get("/timetable", summary="Weekly timetable for the current student's enrolled courses")
async def my_timetable(
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    from app.repositories.schedule_repository import TimetableRepository

    student = await _get_own_student_profile(current_user, db)
    courses_repo = CourseRepository(db)
    all_courses = await courses_repo.list_all_matching()
    enrolled_course_ids = [c.id for c in all_courses if student.id in c.enrolled_student_ids]

    repo = TimetableRepository(db)
    slots = await repo.list_for_courses(enrolled_course_ids)
    return [
        {
            "id": s.id,
            "course_code": s.course_code,
            "course_name": s.course_name,
            "faculty_name": s.faculty_name,
            "day_of_week": s.day_of_week.value,
            "start_time": s.start_time.isoformat(),
            "end_time": s.end_time.isoformat(),
            "room": s.room,
        }
        for s in slots
    ]


@router.get("/calendar-events", summary="Upcoming academic calendar events")
async def my_calendar_events(
    current_user: UserInDB = Depends(require_student),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    from datetime import date as date_cls
    from app.repositories.schedule_repository import CalendarEventRepository

    repo = CalendarEventRepository(db)
    events = await repo.list_upcoming(date_cls.today())
    return [
        {
            "id": e.id,
            "title": e.title,
            "description": e.description,
            "event_date": e.event_date.isoformat(),
            "event_type": e.event_type.value,
        }
        for e in events
    ]
