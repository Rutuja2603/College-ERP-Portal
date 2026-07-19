"""
Pydantic models for the `users` collection and auth-related request/response
payloads. These are the single source of truth for shape/validation of user
data across the API.
"""
from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class UserRole(str, Enum):
    ADMIN = "admin"
    STUDENT = "student"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


# --------------------------------------------------------------------------
# Persistence model (what's stored in Mongo). `id` is the string form of _id.
# --------------------------------------------------------------------------
class UserInDB(BaseModel):
    id: str = Field(alias="_id")
    full_name: str
    email: EmailStr
    hashed_password: str
    role: UserRole
    is_active: bool = True
    is_email_verified: bool = False
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)
    last_login_at: Optional[datetime] = None
    avatar_url: Optional[str] = None

    model_config = {"populate_by_name": True}


# --------------------------------------------------------------------------
# Request payloads
# --------------------------------------------------------------------------
class PasswordStrengthMixin:
    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters long")
        if not any(c.isupper() for c in value):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.islower() for c in value):
            raise ValueError("Password must contain at least one lowercase letter")
        if not any(c.isdigit() for c in value):
            raise ValueError("Password must contain at least one digit")
        return value


class SignupRequest(BaseModel, PasswordStrengthMixin):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str
    role: UserRole = UserRole.STUDENT

    @field_validator("role")
    @classmethod
    def restrict_public_signup_role(cls, value: UserRole) -> UserRole:
        # Public signup is intentionally restricted to students.
        # Admin accounts are seeded/created by an existing admin only.
        if value != UserRole.STUDENT:
            raise ValueError("Public signup is only permitted for the student role")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel, PasswordStrengthMixin):
    token: str
    password: str


class VerifyEmailRequest(BaseModel):
    token: str


class ChangePasswordRequest(BaseModel, PasswordStrengthMixin):
    current_password: str
    password: str


class UpdateProfileRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)


# --------------------------------------------------------------------------
# Response payloads
# --------------------------------------------------------------------------
class UserOut(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    role: UserRole
    is_active: bool
    is_email_verified: bool
    created_at: datetime
    avatar_url: Optional[str] = None


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class AuthResponse(BaseModel):
    user: UserOut
    tokens: TokenPair


class SignupResponse(BaseModel):
    user: UserOut
    dev_verification_url: Optional[str] = None


class DevLinkResponse(BaseModel):
    success: bool = True
    message: str
    dev_url: Optional[str] = None
