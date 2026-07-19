"""
Custom domain exceptions. Services raise these; the global exception
handlers in `app.middleware.exception_handlers` translate them into
consistent JSON HTTP responses.
"""


class AppError(Exception):
    """Base class for all handled application errors."""

    status_code: int = 400

    def __init__(self, message: str, status_code: int | None = None):
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        super().__init__(message)


class NotFoundError(AppError):
    status_code = 404


class ConflictError(AppError):
    status_code = 409


class UnauthorizedError(AppError):
    status_code = 401


class ForbiddenError(AppError):
    status_code = 403


class ValidationAppError(AppError):
    status_code = 422
