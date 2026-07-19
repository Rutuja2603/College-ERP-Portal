"""
Email service.

If SMTP_HOST is configured (see .env), real email is sent via aiosmtplib.
Otherwise, emails are logged (console + logs/app.log) so the full auth
flow (verification link, reset link) is fully testable without needing a
real mail server - this is intentional for local/dev use, not a stub.
"""
import logging

import aiosmtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


class EmailService:
    @staticmethod
    async def _send(to_email: str, subject: str, html_body: str, text_body: str) -> None:
        if not settings.SMTP_HOST:
            logger.info(
                "[DEV EMAIL] To: %s | Subject: %s\n%s", to_email, subject, text_body
            )
            return

        message = EmailMessage()
        message["From"] = settings.SMTP_FROM_EMAIL
        message["To"] = to_email
        message["Subject"] = subject
        message.set_content(text_body)
        message.add_alternative(html_body, subtype="html")

        await aiosmtplib.send(
            message,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USERNAME or None,
            password=settings.SMTP_PASSWORD or None,
            start_tls=settings.SMTP_USE_TLS,
        )
        logger.info("Email sent to %s (subject=%s)", to_email, subject)

    @classmethod
    async def send_verification_email(cls, to_email: str, full_name: str, token: str) -> None:
        link = f"{settings.FRONTEND_URL}/verify-email?token={token}"
        subject = "Verify your College ERP account"
        text_body = (
            f"Hi {full_name},\n\n"
            f"Please verify your email address by opening the link below:\n{link}\n\n"
            f"This link expires in {settings.EMAIL_TOKEN_EXPIRE_MINUTES} minutes.\n"
        )
        html_body = f"""
        <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto">
          <h2 style="color:#1E3A8A">Verify your email</h2>
          <p>Hi {full_name},</p>
          <p>Thanks for signing up for College ERP Portal. Please confirm your email address:</p>
          <p><a href="{link}" style="background:#1E3A8A;color:#fff;padding:10px 18px;
             border-radius:6px;text-decoration:none;display:inline-block">Verify Email</a></p>
          <p style="color:#64748B;font-size:13px">This link expires in
             {settings.EMAIL_TOKEN_EXPIRE_MINUTES} minutes. If you didn't create this account,
             you can ignore this email.</p>
        </div>
        """
        await cls._send(to_email, subject, html_body, text_body)

    @classmethod
    async def send_new_account_email(cls, to_email: str, full_name: str, temp_password: str) -> None:
        subject = "Your College ERP account has been created"
        text_body = (
            f"Hi {full_name},\n\n"
            f"An administrator has created an account for you on College ERP Portal.\n\n"
            f"Login email: {to_email}\n"
            f"Temporary password: {temp_password}\n\n"
            f"Please log in and change this password as soon as possible: "
            f"{settings.FRONTEND_URL}/login\n"
        )
        html_body = f"""
        <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto">
          <h2 style="color:#1E3A8A">Your account is ready</h2>
          <p>Hi {full_name},</p>
          <p>An administrator has created an account for you on College ERP Portal.</p>
          <p style="background:#f7f8fb;border-radius:8px;padding:12px 16px;font-size:14px">
             <strong>Login email:</strong> {to_email}<br/>
             <strong>Temporary password:</strong> {temp_password}
          </p>
          <p><a href="{settings.FRONTEND_URL}/login" style="background:#1E3A8A;color:#fff;padding:10px 18px;
             border-radius:6px;text-decoration:none;display:inline-block">Log in now</a></p>
          <p style="color:#64748B;font-size:13px">For security, please change this password
             immediately after your first login.</p>
        </div>
        """
        await cls._send(to_email, subject, html_body, text_body)

    @classmethod
    async def send_password_reset_email(cls, to_email: str, full_name: str, token: str) -> None:
        link = f"{settings.FRONTEND_URL}/reset-password?token={token}"
        subject = "Reset your College ERP password"
        text_body = (
            f"Hi {full_name},\n\n"
            f"We received a request to reset your password. Open the link below to choose a "
            f"new one:\n{link}\n\n"
            f"This link expires in {settings.RESET_TOKEN_EXPIRE_MINUTES} minutes. "
            f"If you didn't request this, you can safely ignore this email.\n"
        )
        html_body = f"""
        <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto">
          <h2 style="color:#1E3A8A">Reset your password</h2>
          <p>Hi {full_name},</p>
          <p>We received a request to reset your password. Click below to set a new one:</p>
          <p><a href="{link}" style="background:#1E3A8A;color:#fff;padding:10px 18px;
             border-radius:6px;text-decoration:none;display:inline-block">Reset Password</a></p>
          <p style="color:#64748B;font-size:13px">This link expires in
             {settings.RESET_TOKEN_EXPIRE_MINUTES} minutes. If you didn't request this,
             you can ignore this email - your password will not change.</p>
        </div>
        """
        await cls._send(to_email, subject, html_body, text_body)
