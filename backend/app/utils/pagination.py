"""
Shared pagination + sorting dependency for list endpoints.

Usage:
    async def list_students(pagination: PaginationParams = Depends(PaginationParams)): ...

Note: this is intentionally a plain class (not a Pydantic BaseModel). FastAPI
resolves dependency classes by inspecting `__init__`'s parameters directly,
which is what lets each field become its own query parameter with validation.
"""
import math
from typing import Literal

from fastapi import Query

from app.models.common import PaginationMeta


class PaginationParams:
    def __init__(
        self,
        page: int = Query(default=1, ge=1, description="1-indexed page number"),
        page_size: int = Query(default=10, ge=1, le=100, description="Items per page (max 100)"),
        sort_by: str = Query(default="created_at", description="Field to sort by"),
        sort_order: Literal["asc", "desc"] = Query(default="desc"),
    ):
        self.page = page
        self.page_size = page_size
        self.sort_by = sort_by
        self.sort_order = sort_order

    @property
    def skip(self) -> int:
        return (self.page - 1) * self.page_size

    @property
    def mongo_sort_direction(self) -> int:
        return 1 if self.sort_order == "asc" else -1

    def build_meta(self, total_items: int) -> PaginationMeta:
        total_pages = max(1, math.ceil(total_items / self.page_size))
        return PaginationMeta(
            page=self.page,
            page_size=self.page_size,
            total_items=total_items,
            total_pages=total_pages,
        )
