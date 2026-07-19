"""
Shared file-upload helpers: validates image uploads (type + size) and saves
them into a category subfolder under UPLOAD_DIR, returning the public URL
path (served via the /uploads static mount in main.py).
"""
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core.config import settings
from app.core.exceptions import ValidationAppError

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

ALLOWED_DOCUMENT_TYPES = {
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
}
ALLOWED_DOCUMENT_EXTENSIONS = {".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png"}


async def save_image_upload(file: UploadFile, category: str, entity_id: str) -> str:
    """
    Validate and persist an uploaded image. Returns the URL path
    (e.g. '/uploads/students/<id>.jpg') to store on the document.
    """
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise ValidationAppError(
            f"Unsupported file type '{file.content_type}'. Allowed: JPEG, PNG, WEBP."
        )

    extension = Path(file.filename or "").suffix.lower()
    if extension not in ALLOWED_IMAGE_EXTENSIONS:
        extension = ".jpg"

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    contents = await file.read()
    if len(contents) > max_bytes:
        raise ValidationAppError(f"File exceeds the {settings.MAX_UPLOAD_SIZE_MB}MB limit.")
    if len(contents) == 0:
        raise ValidationAppError("Uploaded file is empty.")

    category_dir = Path(settings.UPLOAD_DIR) / category
    category_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{entity_id}_{uuid.uuid4().hex[:8]}{extension}"
    file_path = category_dir / filename
    file_path.write_bytes(contents)

    return f"/uploads/{category}/{filename}"


async def save_document_upload(file: UploadFile, category: str, entity_id: str) -> tuple[str, str]:
    """
    Validate and persist an uploaded document (PDF/Word/image, for
    assignment submissions). Returns (url_path, original_filename).
    """
    if file.content_type not in ALLOWED_DOCUMENT_TYPES:
        raise ValidationAppError(
            f"Unsupported file type '{file.content_type}'. Allowed: PDF, Word documents, JPEG, PNG."
        )

    original_filename = file.filename or "submission"
    extension = Path(original_filename).suffix.lower()
    if extension not in ALLOWED_DOCUMENT_EXTENSIONS:
        raise ValidationAppError("Unsupported file extension.")

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    contents = await file.read()
    if len(contents) > max_bytes:
        raise ValidationAppError(f"File exceeds the {settings.MAX_UPLOAD_SIZE_MB}MB limit.")
    if len(contents) == 0:
        raise ValidationAppError("Uploaded file is empty.")

    category_dir = Path(settings.UPLOAD_DIR) / category
    category_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{entity_id}_{uuid.uuid4().hex[:8]}{extension}"
    file_path = category_dir / filename
    file_path.write_bytes(contents)

    return f"/uploads/{category}/{filename}", original_filename
