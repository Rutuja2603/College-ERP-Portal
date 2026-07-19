"""
Data-access layer for the `refresh_tokens` collection.

Storing refresh tokens server-side (keyed by JWT `jti`) lets us support
proper logout / session revocation, instead of trusting a stateless
refresh token forever until it naturally expires.
"""
from datetime import datetime
from typing import Any, Optional

from motor.motor_asyncio import AsyncIOMotorDatabase


class TokenRepository:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.collection = db.refresh_tokens

    async def store(self, jti: str, user_id: str, expires_at: datetime) -> None:
        await self.collection.insert_one(
            {
                "jti": jti,
                "user_id": user_id,
                "expires_at": expires_at,
                "revoked": False,
            }
        )

    async def get(self, jti: str) -> Optional[dict[str, Any]]:
        return await self.collection.find_one({"jti": jti})

    async def revoke(self, jti: str) -> None:
        await self.collection.update_one({"jti": jti}, {"$set": {"revoked": True}})

    async def revoke_all_for_user(self, user_id: str) -> None:
        await self.collection.update_many(
            {"user_id": user_id}, {"$set": {"revoked": True}}
        )

    async def is_valid(self, jti: str) -> bool:
        doc = await self.get(jti)
        return doc is not None and not doc.get("revoked", False)
