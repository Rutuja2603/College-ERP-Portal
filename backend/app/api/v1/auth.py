"""
Authentication API routes.
"""
import logging

from fastapi import APIRouter, Depends, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_user, get_db
from app.models.common import MessageResponse
from app.models.user import (
    AuthResponse,
    ChangePasswordRequest,
    DevLinkResponse,
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    ResetPasswordRequest,
    SignupRequest,
    SignupResponse,
    TokenPair,
    UpdateProfileRequest,
    UserInDB,
    UserOut,
    VerifyEmailRequest,
)
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Authentication"])


def get_auth_service(db: AsyncIOMotorDatabase = Depends(get_db)) -> AuthService:
    return AuthService(db)


@router.post(
    "/signup",
    response_model=SignupResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new student account",
)
async def signup(payload: SignupRequest, service: AuthService = Depends(get_auth_service)):
    user, dev_url = await service.signup(payload)
    return SignupResponse(user=user, dev_verification_url=dev_url)


@router.post("/login", response_model=AuthResponse, summary="Log in and receive a token pair")
async def login(payload: LoginRequest, service: AuthService = Depends(get_auth_service)):
    return await service.login(payload)


@router.post(
    "/refresh",
    response_model=TokenPair,
    summary="Exchange a valid refresh token for a new token pair",
)
async def refresh(payload: RefreshRequest, service: AuthService = Depends(get_auth_service)):
    return await service.refresh_access_token(payload.refresh_token)


@router.post("/logout", response_model=MessageResponse, summary="Revoke a refresh token")
async def logout(payload: RefreshRequest, service: AuthService = Depends(get_auth_service)):
    await service.logout(payload.refresh_token)
    return MessageResponse(message="Logged out successfully")


@router.post(
    "/verify-email",
    response_model=MessageResponse,
    summary="Verify an account's email using the token emailed to the user",
)
async def verify_email(
    payload: VerifyEmailRequest, service: AuthService = Depends(get_auth_service)
):
    await service.verify_email(payload.token)
    return MessageResponse(message="Email verified successfully")


@router.post(
    "/resend-verification",
    response_model=DevLinkResponse,
    summary="Resend the verification email",
)
async def resend_verification(
    payload: ForgotPasswordRequest, service: AuthService = Depends(get_auth_service)
):
    dev_url = await service.resend_verification_email(payload.email)
    return DevLinkResponse(
        message="If an account with that email exists, a verification link has been sent",
        dev_url=dev_url,
    )


@router.post(
    "/forgot-password",
    response_model=DevLinkResponse,
    summary="Request a password reset email",
)
async def forgot_password(
    payload: ForgotPasswordRequest, service: AuthService = Depends(get_auth_service)
):
    dev_url = await service.forgot_password(payload.email)
    return DevLinkResponse(
        message="If an account with that email exists, a reset link has been sent",
        dev_url=dev_url,
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Reset password using the token emailed to the user",
)
async def reset_password(
    payload: ResetPasswordRequest, service: AuthService = Depends(get_auth_service)
):
    await service.reset_password(payload.token, payload.password)
    return MessageResponse(message="Password has been reset. Please log in again")


@router.post(
    "/change-password",
    response_model=MessageResponse,
    summary="Change password while logged in",
)
async def change_password(
    payload: ChangePasswordRequest,
    current_user: UserInDB = Depends(get_current_user),
    service: AuthService = Depends(get_auth_service),
):
    await service.change_password(current_user.id, payload.current_password, payload.password)
    return MessageResponse(message="Password changed successfully. Please log in again")


@router.get("/me", response_model=UserOut, summary="Get the current authenticated user")
async def get_me(current_user: UserInDB = Depends(get_current_user)):
    return UserOut(**current_user.model_dump())


@router.put("/me", response_model=UserOut, summary="Update the current user's own profile")
async def update_me(
    payload: UpdateProfileRequest,
    current_user: UserInDB = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    repo = UserRepository(db)
    updated = await repo.update(current_user.id, {"full_name": payload.full_name})
    return UserOut(**updated.model_dump())
