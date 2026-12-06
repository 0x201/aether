from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from src.domain.danmaku.entities import DanmakuEntity


@dataclass(frozen=True, slots=True)
class DanmakuSearchResult:
    """A danmaku row enriched with room data for list queries."""

    danmaku: DanmakuEntity
    room_name: str | None


class DanmakuSearchRepository(Protocol):
    """Read-side port for paginated danmaku search."""

    async def search(
        self,
        user_name: str | None = None,
        content: str | None = None,
        room_id: int | None = None,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
        user_level_min: int | None = None,
        user_level_max: int | None = None,
        fan_medal_level_min: int | None = None,
        fan_medal_level_max: int | None = None,
        fan_medal_name: str | None = None,
        keyword: str | None = None,
        limit: int = 100,
        offset: int = 0,
        sort: str | None = None,
    ) -> list[DanmakuSearchResult]: ...

    async def count_search(
        self,
        user_name: str | None = None,
        content: str | None = None,
        room_id: int | None = None,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
        user_level_min: int | None = None,
        user_level_max: int | None = None,
        fan_medal_level_min: int | None = None,
        fan_medal_level_max: int | None = None,
        fan_medal_name: str | None = None,
        keyword: str | None = None,
    ) -> int: ...
