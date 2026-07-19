"""
Data-access layer for the `fees` collection.
"""
from datetime import date, datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.fee import FeeInDB
from app.utils.pagination import PaginationParams


def _doc_to_fee(doc: dict[str, Any]) -> FeeInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return FeeInDB(**doc)


def _serialize_dates(data: dict[str, Any]) -> dict[str, Any]:
    result = dict(data)
    for key, value in result.items():
        if isinstance(value, date) and not isinstance(value, datetime):
            result[key] = value.isoformat()
    return result


class FeeRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.fees

    async def create(self, data: dict[str, Any]) -> FeeInDB:
        now = datetime.now(timezone.utc)
        payload = _serialize_dates(data)
        payload["created_at"] = now
        payload["updated_at"] = now
        result = await self.collection.insert_one(payload)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_fee(created)

    async def get_by_id(self, fee_id: str) -> Optional[FeeInDB]:
        try:
            oid = ObjectId(fee_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_fee(doc) if doc else None

    async def update(self, fee_id: str, updates: dict[str, Any]) -> Optional[FeeInDB]:
        payload = _serialize_dates(updates)
        payload["updated_at"] = datetime.now(timezone.utc)
        await self.collection.update_one({"_id": ObjectId(fee_id)}, {"$set": payload})
        return await self.get_by_id(fee_id)

    async def delete(self, fee_id: str) -> bool:
        result = await self.collection.delete_one({"_id": ObjectId(fee_id)})
        return result.deleted_count > 0

    def _build_filter(
        self,
        student_id: Optional[str],
        semester: Optional[int],
        department: Optional[str],
        status: Optional[str],
        fee_type: Optional[str],
    ) -> dict[str, Any]:
        query: dict[str, Any] = {}
        if student_id:
            query["student_id"] = student_id
        if semester is not None:
            query["semester"] = semester
        if department:
            query["department"] = department
        if status:
            query["status"] = status
        if fee_type:
            query["fee_type"] = fee_type
        return query

    async def list_paginated(
        self,
        pagination: PaginationParams,
        student_id: Optional[str] = None,
        semester: Optional[int] = None,
        department: Optional[str] = None,
        status: Optional[str] = None,
        fee_type: Optional[str] = None,
    ) -> tuple[list[FeeInDB], int]:
        query = self._build_filter(student_id, semester, department, status, fee_type)
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort(pagination.sort_by, pagination.mongo_sort_direction)
            .skip(pagination.skip)
            .limit(pagination.page_size)
        )
        docs = await cursor.to_list(length=pagination.page_size)
        return [_doc_to_fee(doc) for doc in docs], total

    async def list_all_matching(
        self,
        student_id: Optional[str] = None,
        semester: Optional[int] = None,
        department: Optional[str] = None,
        status: Optional[str] = None,
        fee_type: Optional[str] = None,
    ) -> list[FeeInDB]:
        query = self._build_filter(student_id, semester, department, status, fee_type)
        cursor = self.collection.find(query).sort("due_date", 1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_fee(doc) for doc in docs]

    async def list_for_student(self, student_id: str) -> list[FeeInDB]:
        cursor = self.collection.find({"student_id": student_id}).sort("due_date", 1)
        docs = await cursor.to_list(length=None)
        return [_doc_to_fee(doc) for doc in docs]

    async def pending_fees_rows(self, department: Optional[str] = None) -> list[dict[str, Any]]:
        match: dict[str, Any] = {"status": {"$in": ["pending", "partial", "overdue"]}}
        if department:
            match["department"] = department

        pipeline = [
            {"$match": match},
            {
                "$group": {
                    "_id": "$student_id",
                    "student_name": {"$first": "$student_name"},
                    "roll_number": {"$first": "$roll_number"},
                    "department": {"$first": "$department"},
                    "total_due": {"$sum": "$amount_due"},
                    "total_paid": {"$sum": "$amount_paid"},
                    "overdue_count": {"$sum": {"$cond": [{"$eq": ["$status", "overdue"]}, 1, 0]}},
                }
            },
            {"$sort": {"roll_number": 1}},
        ]
        cursor = self.collection.aggregate(pipeline)
        return await cursor.to_list(length=None)

    async def total_collected(self) -> float:
        pipeline = [{"$group": {"_id": None, "total": {"$sum": "$amount_paid"}}}]
        cursor = self.collection.aggregate(pipeline)
        results = await cursor.to_list(length=1)
        return results[0]["total"] if results else 0.0

    async def monthly_collection(self, months: int = 6) -> list[dict[str, Any]]:
        """Fee revenue collected, grouped by 'YYYY-MM' of last_payment_date.
        Done in Python rather than via aggregation, for the same portability
        reason as StudentRepository.admissions_by_month."""
        docs = await self.collection.find(
            {"amount_paid": {"$gt": 0}}, {"last_payment_date": 1, "amount_paid": 1}
        ).to_list(length=None)
        totals: dict[str, float] = {}
        for doc in docs:
            payment_date = doc.get("last_payment_date")
            if not payment_date:
                continue
            month_key = str(payment_date)[:7]
            totals[month_key] = totals.get(month_key, 0) + doc.get("amount_paid", 0)
        sorted_months = sorted(totals.keys())[-months:]
        return [{"_id": m, "total": totals[m]} for m in sorted_months]

    async def count_pending(self) -> int:
        return await self.collection.count_documents({"status": {"$in": ["pending", "partial", "overdue"]}})
