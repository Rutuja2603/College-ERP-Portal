"""
Security utilities: password hashing (bcrypt) and JWT token
creation/verification for access tokens, refresh tokens,
email-verification tokens and password-reset tokens.
"""
import uuid
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Any

import bcrypt
from jose import JWTError, jwt

from app.core.config import settings


class TokenType(str, Enum):
    ACCESS = "access"
    REFRESH = "refresh"
    EMAIL_VERIFY = "email_verify"
    PASSWORD_RESET = "password_reset"


# --------------------------------------------------------------------------
# Password hashing (bcrypt used directly - avoids passlib's bcrypt backend
# detection, which has known incompatibilities with recent bcrypt releases)
# --------------------------------------------------------------------------
_BCRYPT_MAX_BYTES = 72  # bcrypt silently ignores bytes beyond this - enforce explicitly


def hash_password(plain_password: str) -> str:
    password_bytes = plain_password.encode("utf-8")[:_BCRYPT_MAX_BYTES]
    hashed = bcrypt.hashpw(password_bytes, bcrypt.gensalt(rounds=12))
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    password_bytes = plain_password.encode("utf-8")[:_BCRYPT_MAX_BYTES]
    try:
        return bcrypt.checkpw(password_bytes, hashed_password.encode("utf-8"))
    except ValueError:
        return False


# --------------------------------------------------------------------------
# JWT helpers
# --------------------------------------------------------------------------
def _create_token(
    subject: str,
    token_type: TokenType,
    expires_delta: timedelta,
    secret_key: str,
    extra_claims: dict[str, Any] | None = None,
) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type.value,
        "iat": now,
        "exp": now + expires_delta,
        "jti": str(uuid.uuid4()),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, secret_key, algorithm=settings.JWT_ALGORITHM)


def create_access_token(user_id: str, role: str) -> str:
    return _create_token(
        subject=user_id,
        token_type=TokenType.ACCESS,
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        secret_key=settings.JWT_SECRET_KEY,
        extra_claims={"role": role},
    )


def create_refresh_token(user_id: str) -> str:
    return _create_token(
        subject=user_id,
        token_type=TokenType.REFRESH,
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        secret_key=settings.JWT_REFRESH_SECRET_KEY,
    )


def create_email_verification_token(user_id: str) -> str:
    return _create_token(
        subject=user_id,
        token_type=TokenType.EMAIL_VERIFY,
        expires_delta=timedelta(minutes=settings.EMAIL_TOKEN_EXPIRE_MINUTES),
        secret_key=settings.JWT_SECRET_KEY,
    )


def create_password_reset_token(user_id: str) -> str:
    return _create_token(
        subject=user_id,
        token_type=TokenType.PASSWORD_RESET,
        expires_delta=timedelta(minutes=settings.RESET_TOKEN_EXPIRE_MINUTES),
        secret_key=settings.JWT_SECRET_KEY,
    )


def decode_token(token: str, secret_key: str, expected_type: TokenType) -> dict[str, Any]:
    """
    Decode and validate a JWT. Raises `jose.JWTError` on any problem
    (bad signature, expired, wrong type, malformed). Callers should
    catch `JWTError` and translate it into an HTTP 401.
    """
    payload = jwt.decode(token, secret_key, algorithms=[settings.JWT_ALGORITHM])
    if payload.get("type") != expected_type.value:
        raise JWTError(f"Invalid token type: expected {expected_type.value}")
    return payload


def decode_access_token(token: str) -> dict[str, Any]:
    return decode_token(token, settings.JWT_SECRET_KEY, TokenType.ACCESS)


def decode_refresh_token(token: str) -> dict[str, Any]:
    return decode_token(token, settings.JWT_REFRESH_SECRET_KEY, TokenType.REFRESH)


def decode_email_token(token: str) -> dict[str, Any]:
    return decode_token(token, settings.JWT_SECRET_KEY, TokenType.EMAIL_VERIFY)


def decode_reset_token(token: str) -> dict[str, Any]:
    return decode_token(token, settings.JWT_SECRET_KEY, TokenType.PASSWORD_RESET)
