"""
One-time startup seeding: ensures at least one admin account exists so
there's always a way into the system on a fresh database. Controlled by
DEFAULT_ADMIN_* variables in .env.
"""
import logging

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.security import hash_password
from app.models.user import UserRole
from app.repositories.user_repository import UserRepository

logger = logging.getLogger(__name__)


async def seed_default_admin(db: AsyncIOMotorDatabase) -> None:
    repo = UserRepository(db)
    if await repo.any_admin_exists():
        return

    await repo.create(
        {
            "full_name": settings.DEFAULT_ADMIN_NAME,
            "email": settings.DEFAULT_ADMIN_EMAIL.lower(),
            "hashed_password": hash_password(settings.DEFAULT_ADMIN_PASSWORD),
            "role": UserRole.ADMIN.value,
            "is_active": True,
            "is_email_verified": True,
        }
    )
    logger.warning(
        "No admin account existed - seeded default admin '%s'. "
        "Log in and change this password immediately.",
        settings.DEFAULT_ADMIN_EMAIL,
    )
