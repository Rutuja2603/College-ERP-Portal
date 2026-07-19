"""
Data-access layer for the `assignments` and `assignment_submissions`
collections.
"""
from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.assignment import AssignmentInDB, SubmissionInDB


def _doc_to_assignment(doc: dict[str, Any]) -> AssignmentInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return AssignmentInDB(**doc)


def _doc_to_submission(doc: dict[str, Any]) -> SubmissionInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return SubmissionInDB(**doc)


class AssignmentRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.assignments
        self.submissions = db.assignment_submissions

    # -- Assignments --------------------------------------------------
    async def create(self, data: dict[str, Any]) -> AssignmentInDB:
        data["created_at"] = datetime.now(timezone.utc)
        result = await self.collection.insert_one(data)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_assignment(created)

    async def get_by_id(self, assignment_id: str) -> Optional[AssignmentInDB]:
        try:
            oid = ObjectId(assignment_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_assignment(doc) if doc else None

    async def delete(self, assignment_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(assignment_id)})
        await self.submissions.delete_many({"assignment_id": assignment_id})
        return result.deleted_count > 0

    async def list_by_course(self, course_id: str) -> list[AssignmentInDB]:
        cursor = self.collection.find({"course_id": course_id}).sort("due_date", 1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_assignment(doc) for doc in docs]

    async def list_paginated(
        self, page: int, page_size: int, course_id: Optional[str] = None
    ) -> tuple[list[AssignmentInDB], int]:
        query: dict[str, Any] = {}
        if course_id:
            query["course_id"] = course_id
        total = await self.collection.count_documents(query)
        skip = (page - 1) * page_size
        cursor = self.collection.find(query).sort("due_date", -1).skip(skip).limit(page_size)
        docs = await cursor.to_list(length=page_size)
        return [_doc_to_assignment(doc) for doc in docs], total

    async def list_for_courses(self, course_ids: list[str]) -> list[AssignmentInDB]:
        cursor = self.collection.find({"course_id": {"$in": course_ids}}).sort("due_date", 1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_assignment(doc) for doc in docs]

    # -- Submissions ----------------------------------------------------
    async def create_submission(self, data: dict[str, Any]) -> SubmissionInDB:
        data["submitted_at"] = datetime.now(timezone.utc)
        result = await self.submissions.insert_one(data)
        created = await self.submissions.find_one({"_id": result.inserted_id})
        return _doc_to_submission(created)

    async def get_submission_by_id(self, submission_id: str) -> Optional[SubmissionInDB]:
        try:
            oid = ObjectId(submission_id)
        except InvalidId:
            return None
        doc = await self.submissions.find_one({"_id": oid})
        return _doc_to_submission(doc) if doc else None

    async def get_submission_for_student(
        self, assignment_id: str, student_id: str
    ) -> Optional[SubmissionInDB]:
        doc = await self.submissions.find_one(
            {"assignment_id": assignment_id, "student_id": student_id}
        )
        return _doc_to_submission(doc) if doc else None

    async def update_submission(self, submission_id: str, updates: dict[str, Any]) -> Optional[SubmissionInDB]:
        await self.submissions.update_one({"_id": ObjectId(submission_id)}, {"$set": updates})
        return await self.get_submission_by_id(submission_id)

    async def list_submissions_for_assignment(self, assignment_id: str) -> list[SubmissionInDB]:
        cursor = self.submissions.find({"assignment_id": assignment_id}).sort("submitted_at", 1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_submission(doc) for doc in docs]

    async def get_submissions_map(
        self, assignment_ids: list[str], student_id: str
    ) -> dict[str, SubmissionInDB]:
        cursor = self.submissions.find(
            {"assignment_id": {"$in": assignment_ids}, "student_id": student_id}
        )
        docs = await cursor.to_list(length=None)
        return {doc["assignment_id"]: _doc_to_submission(doc) for doc in docs}
