"""
Shared FastAPI dependencies:
  - `get_db`               -> the Motor database instance
  - `get_current_user`      -> decodes the bearer access token, loads the user
  - `require_role(...)`     -> factory for role-based access guards
"""
from jose import JWTError
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.db.mongodb import get_database
from app.models.user import UserInDB, UserRole
from app.repositories.user_repository import UserRepository

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/v1/auth/login", auto_error=False)


def get_db() -> AsyncIOMotorDatabase:
    return get_database()


async def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> UserInDB:
    if token is None:
        raise UnauthorizedError("Not authenticated")

    try:
        payload = decode_access_token(token)
    except JWTError as exc:
        raise UnauthorizedError("Invalid or expired access token") from exc

    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedError("Invalid access token")

    repo = UserRepository(db)
    user = await repo.get_by_id(user_id)
    if not user:
        raise UnauthorizedError("User no longer exists")
    if not user.is_active:
        raise ForbiddenError("This account has been deactivated")
    return user


def require_role(*allowed_roles: UserRole):
    """Dependency factory: `Depends(require_role(UserRole.ADMIN))`."""

    async def _guard(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
        if current_user.role not in allowed_roles:
            raise ForbiddenError(
                f"This action requires one of the following roles: "
                f"{', '.join(r.value for r in allowed_roles)}"
            )
        return current_user

    return _guard


require_admin = require_role(UserRole.ADMIN)
require_student = require_role(UserRole.STUDENT)
require_any_role = require_role(UserRole.ADMIN, UserRole.STUDENT)
