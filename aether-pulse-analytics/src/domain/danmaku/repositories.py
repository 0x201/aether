from abc import ABC, abstractmethod
from datetime import datetime

from .entities import (
    CaptureJobEntity,
    DanmakuAnalysisEntity,
    DanmakuEntity,
)
from .value_objects import CaptureJobStatus


class DanmakuRepository(ABC):
    # =================================================
    # Commands
    # =================================================
    @abstractmethod
    async def add(self, danmaku: DanmakuEntity) -> DanmakuEntity:
        raise NotImplementedError

    @abstractmethod
    async def add_in_batch(self, danmakus: list[DanmakuEntity]) -> int:
        raise NotImplementedError

    @abstractmethod
    async def update(
        self,
        danmaku_id: int,
        user_name: str | None = None,
        content: str | None = None,
        fan_medal_name: str | None = None,
        fan_medal_level: int | None = None,
        user_level: int | None = None,
    ) -> bool:
        raise NotImplementedError

    @abstractmethod
    async def delete(self, danmaku_id: int) -> bool:
        raise NotImplementedError

    # =================================================
    # Queries
    # =================================================
    @abstractmethod
    async def get_by_id(self, danmaku_id: int) -> DanmakuEntity | None:
        raise NotImplementedError

    @abstractmethod
    async def get_by_room(self, room_id: int, limit: int = 100) -> list[DanmakuEntity]:
        raise NotImplementedError

    @abstractmethod
    async def get_by_user(self, user_name: str) -> list[DanmakuEntity]:
        raise NotImplementedError

    @abstractmethod
    async def get_in_time_range(
        self,
        start_time: datetime,
        end_time: datetime,
        room_id: int | None = None,
    ) -> list[DanmakuEntity]:
        raise NotImplementedError

    @abstractmethod
    async def get_recent(
        self,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
        room_id: int | None = None,
        limit: int = 10,
        offset: int = 0,
    ) -> list[DanmakuEntity]:
        raise NotImplementedError

    @abstractmethod
    async def get_recent_room_ids(self, within_hours: int = 24) -> list[int]:
        raise NotImplementedError

    @abstractmethod
    async def count(
        self,
        room_id: int | None = None,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
    ) -> int:
        raise NotImplementedError

    @abstractmethod
    async def count_unique_users(
        self,
        room_id: int | None = None,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
    ) -> int:
        raise NotImplementedError

    @abstractmethod
    async def count_active_rooms(
        self,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
    ) -> int:
        raise NotImplementedError

    @abstractmethod
    async def get_peak_hour(
        self,
        room_id: int | None = None,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
    ) -> int | None:
        raise NotImplementedError


class CaptureJobRepository(ABC):
    @abstractmethod
    async def add(self, entity: CaptureJobEntity) -> CaptureJobEntity:
        raise NotImplementedError

    @abstractmethod
    async def update_status(
        self,
        job_id: int,
        status: CaptureJobStatus,
        end_time: datetime | None = None,
    ) -> bool:
        raise NotImplementedError

    @abstractmethod
    async def get_by_room_id(
        self, room_id: int, status: CaptureJobStatus | None = None
    ) -> CaptureJobEntity | None:
        raise NotImplementedError

    @abstractmethod
    async def get_list(
        self, status: CaptureJobStatus | None = None
    ) -> list[CaptureJobEntity]:
        raise NotImplementedError

    @abstractmethod
    async def get_active(self) -> list[CaptureJobEntity]:
        raise NotImplementedError

    @abstractmethod
    async def search(
        self,
        page: int = 1,
        limit: int = 10,
        sort: str | None = None,
        status: CaptureJobStatus | None = None,
    ) -> tuple[list[CaptureJobEntity], int]:
        raise NotImplementedError


class DanmakuAnalysisRepository(ABC):
    @abstractmethod
    async def add(self, entity_to_add: DanmakuAnalysisEntity) -> DanmakuAnalysisEntity:
        raise NotImplementedError

    @abstractmethod
    async def get_analysis(
        self,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
        type: str | None = None,
        room_id: int | None = None,
    ) -> DanmakuAnalysisEntity | None:
        raise NotImplementedError

    @abstractmethod
    async def list_analyses(
        self,
        start_time: datetime | None = None,
        end_time: datetime | None = None,
        type: str | None = None,
        room_id: int | None = None,
        limit: int = 100,
    ) -> list[DanmakuAnalysisEntity]:
        raise NotImplementedError
