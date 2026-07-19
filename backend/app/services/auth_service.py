"""
Authentication business logic. Routes in `app.api.v1.auth` stay thin and
delegate all real work here, so the logic is unit-testable independent of
FastAPI and reusable from other entry points (e.g. an admin CLI/seed script).
"""
import logging
from datetime import datetime, timedelta, timezone

from jose import JWTError
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.exceptions import ConflictError, UnauthorizedError, ValidationAppError
from app.core.security import (
    create_access_token,
    create_email_verification_token,
    create_password_reset_token,
    create_refresh_token,
    decode_email_token,
    decode_refresh_token,
    decode_reset_token,
    hash_password,
    verify_password,
)
from app.models.user import (
    AuthResponse,
    LoginRequest,
    SignupRequest,
    TokenPair,
    UserOut,
    UserRole,
)
from app.repositories.token_repository import TokenRepository
from app.repositories.user_repository import UserRepository
from app.services.email_service import EmailService

logger = logging.getLogger(__name__)


class AuthService:
    def __init__(self, db: AsyncIOMotorDatabase):
        self.users = UserRepository(db)
        self.tokens = TokenRepository(db)

    # ----------------------------------------------------------------
    # Signup
    # ----------------------------------------------------------------
    async def signup(self, payload: SignupRequest) -> tuple[UserOut, str | None]:
        existing = await self.users.get_by_email(payload.email)
        if existing:
            raise ConflictError("An account with this email already exists")

        user = await self.users.create(
            {
                "full_name": payload.full_name,
                "email": payload.email.lower(),
                "hashed_password": hash_password(payload.password),
                "role": payload.role.value,
                "is_active": True,
                "is_email_verified": False,
            }
        )

        verify_token = create_email_verification_token(user.id)
        await EmailService.send_verification_email(user.email, user.full_name, verify_token)
        logger.info("New user signed up: %s (role=%s)", user.email, user.role)

        dev_url = self._dev_link("verify-email", verify_token)
        return UserOut(**user.model_dump()), dev_url

    @staticmethod
    def _dev_link(path: str, token: str) -> str | None:
        """Return a clickable verify/reset link only when no real SMTP server
        is configured - lets the frontend surface it directly instead of the
        person having to dig through backend console logs."""
        if settings.SMTP_HOST:
            return None
        return f"{settings.FRONTEND_URL}/{path}?token={token}"

    # ----------------------------------------------------------------
    # Login
    # ----------------------------------------------------------------
    async def login(self, payload: LoginRequest) -> AuthResponse:
        user = await self.users.get_by_email(payload.email)
        if not user or not verify_password(payload.password, user.hashed_password):
            raise UnauthorizedError("Invalid email or password")

        if not user.is_active:
            raise UnauthorizedError("This account has been deactivated. Contact an admin.")

        tokens = await self._issue_token_pair(user.id, user.role.value)
        await self.users.record_login(user.id)
        logger.info("User logged in: %s", user.email)
        return AuthResponse(user=UserOut(**user.model_dump()), tokens=tokens)

    # ----------------------------------------------------------------
    # Token refresh / logout
    # ----------------------------------------------------------------
    async def _issue_token_pair(self, user_id: str, role: str) -> TokenPair:
        access_token = create_access_token(user_id, role)
        refresh_token = create_refresh_token(user_id)
        payload = decode_refresh_token(refresh_token)
        expires_at = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        await self.tokens.store(payload["jti"], user_id, expires_at)
        return TokenPair(access_token=access_token, refresh_token=refresh_token)

    async def refresh_access_token(self, refresh_token: str) -> TokenPair:
        try:
            payload = decode_refresh_token(refresh_token)
        except JWTError as exc:
            raise UnauthorizedError("Invalid or expired refresh token") from exc

        jti = payload.get("jti")
        if not jti or not await self.tokens.is_valid(jti):
            raise UnauthorizedError("Refresh token has been revoked or is unknown")

        user = await self.users.get_by_id(payload["sub"])
        if not user or not user.is_active:
            raise UnauthorizedError("User account is no longer active")

        # Rotate: revoke the old refresh token and issue a brand new pair.
        await self.tokens.revoke(jti)
        return await self._issue_token_pair(user.id, user.role.value)

    async def logout(self, refresh_token: str) -> None:
        try:
            payload = decode_refresh_token(refresh_token)
        except JWTError:
            return  # already invalid/expired - logout is idempotent
        jti = payload.get("jti")
        if jti:
            await self.tokens.revoke(jti)

    # ----------------------------------------------------------------
    # Email verification
    # ----------------------------------------------------------------
    async def verify_email(self, token: str) -> None:
        try:
            payload = decode_email_token(token)
        except JWTError as exc:
            raise ValidationAppError("Verification link is invalid or has expired") from exc

        user = await self.users.get_by_id(payload["sub"])
        if not user:
            raise ValidationAppError("Verification link is invalid or has expired")
        if user.is_email_verified:
            return
        await self.users.mark_email_verified(user.id)
        logger.info("Email verified for user: %s", user.email)

    async def resend_verification_email(self, email: str) -> str | None:
        user = await self.users.get_by_email(email)
        if not user or user.is_email_verified:
            return None  # don't leak whether the account exists
        token = create_email_verification_token(user.id)
        await EmailService.send_verification_email(user.email, user.full_name, token)
        return self._dev_link("verify-email", token)

    # ----------------------------------------------------------------
    # Forgot / reset password
    # ----------------------------------------------------------------
    async def forgot_password(self, email: str) -> str | None:
        user = await self.users.get_by_email(email)
        if not user:
            return None  # don't leak whether the account exists
        token = create_password_reset_token(user.id)
        await EmailService.send_password_reset_email(user.email, user.full_name, token)
        logger.info("Password reset requested for: %s", user.email)
        return self._dev_link("reset-password", token)

    async def reset_password(self, token: str, new_password: str) -> None:
        try:
            payload = decode_reset_token(token)
        except JWTError as exc:
            raise ValidationAppError("Reset link is invalid or has expired") from exc

        user = await self.users.get_by_id(payload["sub"])
        if not user:
            raise ValidationAppError("Reset link is invalid or has expired")

        await self.users.set_password(user.id, hash_password(new_password))
        await self.tokens.revoke_all_for_user(user.id)  # force re-login everywhere
        logger.info("Password reset completed for: %s", user.email)

    async def change_password(
        self, user_id: str, current_password: str, new_password: str
    ) -> None:
        user = await self.users.get_by_id(user_id)
        if not user or not verify_password(current_password, user.hashed_password):
            raise UnauthorizedError("Current password is incorrect")
        await self.users.set_password(user.id, hash_password(new_password))
        await self.tokens.revoke_all_for_user(user.id)
