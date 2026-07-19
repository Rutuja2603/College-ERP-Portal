"""
Response model for the admin Activity History page - a read-only view
onto the `audit_logs` collection that every module has been writing to
since Part 2.
"""
from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel


class ActivityLogEntry(BaseModel):
    id: str
    action: str
    entity_type: str
    entity_id: str
    performed_by: str
    performed_by_name: str
    details: dict[str, Any]
    timestamp: datetime
