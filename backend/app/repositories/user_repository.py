"""
Data-access layer for the `users` collection. No business logic lives
here - only translation between MongoDB documents and Pydantic models.
"""
from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from bson.errors import InvalidId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.user import UserInDB, UserRole


def _doc_to_user(doc: dict[str, Any]) -> UserInDB:
    doc = dict(doc)
    doc["_id"] = str(doc["_id"])
    return UserInDB(**doc)


class UserRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.users

    async def create(self, user_data: dict[str, Any]) -> UserInDB:
        now = datetime.now(timezone.utc)
        user_data["created_at"] = now
        user_data["updated_at"] = now
        result = await self.collection.insert_one(user_data)
        created = await self.collection.find_one({"_id": result.inserted_id})
        return _doc_to_user(created)

    async def get_by_id(self, user_id: str) -> Optional[UserInDB]:
        try:
            oid = ObjectId(user_id)
        except InvalidId:
            return None
        doc = await self.collection.find_one({"_id": oid})
        return _doc_to_user(doc) if doc else None

    async def get_by_email(self, email: str) -> Optional[UserInDB]:
        doc = await self.collection.find_one({"email": email.lower()})
        return _doc_to_user(doc) if doc else None

    async def update(self, user_id: str, updates: dict[str, Any]) -> Optional[UserInDB]:
        updates["updated_at"] = datetime.now(timezone.utc)
        await self.collection.update_one({"_id": ObjectId(user_id)}, {"$set": updates})
        return await self.get_by_id(user_id)

    async def set_password(self, user_id: str, hashed_password: str) -> None:
        await self.update(user_id, {"hashed_password": hashed_password})

    async def mark_email_verified(self, user_id: str) -> None:
        await self.update(user_id, {"is_email_verified": True})

    async def record_login(self, user_id: str) -> None:
        await self.update(user_id, {"last_login_at": datetime.now(timezone.utc)})

    async def count_by_role(self, role: UserRole) -> int:
        return await self.collection.count_documents({"role": role.value})

    async def any_admin_exists(self) -> bool:
        count = await self.collection.count_documents({"role": UserRole.ADMIN.value})
        return count > 0
