"""
Admin-only Assignments Management API routes.
"""
from typing import Optional

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_db, require_admin
from app.models.assignment import (
    AssignmentCreateRequest,
    AssignmentOut,
    GradeSubmissionRequest,
    SubmissionOut,
)
from app.models.common import MessageResponse, PaginatedResponse, PaginationMeta
from app.models.user import UserInDB
from app.services.assignment_service import AssignmentService

router = APIRouter(prefix="/admin/assignments", tags=["Admin - Assignments"])


def get_assignment_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> AssignmentService:
    return AssignmentService(db)


@router.post("", response_model=AssignmentOut, summary="Create a new assignment for a course")
async def create_assignment(
    payload: AssignmentCreateRequest,
    current_user: UserInDB = Depends(require_admin),
    service: AssignmentService = Depends(get_assignment_service),
):
    assignment = await service.create_assignment(payload, actor_user_id=current_user.id)
    return AssignmentOut(**assignment.model_dump())


@router.get("", response_model=PaginatedResponse[AssignmentOut], summary="List assignments")
async def list_assignments(
    course_id: Optional[str] = None,
    page: int = 1,
    page_size: int = 20,
    current_user: UserInDB = Depends(require_admin),
    service: AssignmentService = Depends(get_assignment_service),
):
    assignments, total = await service.list_assignments(page, page_size, course_id)
    total_pages = max(1, -(-total // page_size))
    return PaginatedResponse(
        items=[AssignmentOut(**a.model_dump()) for a in assignments],
        meta=PaginationMeta(page=page, page_size=page_size, total_items=total, total_pages=total_pages),
    )


@router.get("/{assignment_id}/submissions", response_model=list[SubmissionOut], summary="List submissions for grading")
async def list_submissions(
    assignment_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: AssignmentService = Depends(get_assignment_service),
):
    submissions = await service.get_submissions_for_assignment(assignment_id)
    return [SubmissionOut(**s.model_dump()) for s in submissions]


@router.put("/submissions/{submission_id}/grade", response_model=SubmissionOut, summary="Grade a submission")
async def grade_submission(
    submission_id: str,
    payload: GradeSubmissionRequest,
    current_user: UserInDB = Depends(require_admin),
    service: AssignmentService = Depends(get_assignment_service),
):
    submission = await service.grade_submission(submission_id, payload, actor_user_id=current_user.id)
    return SubmissionOut(**submission.model_dump())


@router.delete("/{assignment_id}", response_model=MessageResponse, summary="Delete an assignment")
async def delete_assignment(
    assignment_id: str,
    current_user: UserInDB = Depends(require_admin),
    service: AssignmentService = Depends(get_assignment_service),
):
    await service.delete_assignment(assignment_id, actor_user_id=current_user.id)
    return MessageResponse(message="Assignment deleted")
