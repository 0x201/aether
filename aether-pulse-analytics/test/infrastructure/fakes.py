from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import cast

from src.infrastructure.database.interfaces import DatabaseSessionManager


class FakeResult:
    def __init__(self, rows: list | None = None, scalar_value=None) -> None:
        self._rows = list(rows or [])
        self._scalar = scalar_value

    def fetchall(self) -> list:
        return list(self._rows)

    def first(self):
        return self._rows[0] if self._rows else None

    def scalar(self):
        return self._scalar

    def scalar_one_or_none(self):
        return self._rows[0] if self._rows else None

    def scalars(self) -> FakeResult:
        return self

    def all(self) -> list:
        return list(self._rows)

    def unique(self) -> FakeResult:
        return self


class FakeSession:
    def __init__(self) -> None:
        self.added: list = []
        self.add_all_calls: list[list] = []
        self.executed: list = []
        self.flushed = 0
        self.committed = 0
        self.rolled_back = 0
        self.closed = 0
        self.refreshed: list = []
        self._results: list[FakeResult] = []
        self.next_id = 1

    def queue_result(self, result: FakeResult) -> None:
        self._results.append(result)

    def add(self, instance) -> None:
        self.added.append(instance)
        if getattr(instance, "id", "missing") is None:
            instance.id = self.next_id
            self.next_id += 1

    def add_all(self, instances) -> None:
        items = list(instances)
        self.add_all_calls.append(items)
        for item in items:
            self.add(item)

    async def flush(self) -> None:
        self.flushed += 1

    async def commit(self) -> None:
        self.committed += 1

    async def rollback(self) -> None:
        self.rolled_back += 1

    async def close(self) -> None:
        self.closed += 1

    async def refresh(self, instance) -> None:
        self.refreshed.append(instance)

    async def execute(self, stmt) -> FakeResult:
        self.executed.append(stmt)
        if self._results:
            return self._results.pop(0)
        return FakeResult([])


class FakeSessionManager:
    def __init__(self, session: FakeSession | None = None) -> None:
        self.session = session or FakeSession()
        self.uow_calls = 0
        self.session_calls = 0

    @asynccontextmanager
    async def async_session(self) -> AsyncGenerator[FakeSession]:
        self.session_calls += 1
        try:
            yield self.session
        except Exception:
            await self.session.rollback()
            raise
        finally:
            await self.session.close()

    @asynccontextmanager
    async def async_uow(self) -> AsyncGenerator[FakeSession]:
        self.uow_calls += 1
        try:
            yield self.session
            await self.session.commit()
        except Exception:
            await self.session.rollback()
            raise
        finally:
            await self.session.close()


class FakeManagerProvider:
    def __init__(self, manager: FakeSessionManager | None = None) -> None:
        self.manager = manager or FakeSessionManager()
        self.initialised = 0
        self.disposed = 0

    def __call__(self) -> DatabaseSessionManager:
        return cast(DatabaseSessionManager, self.manager)

    async def initialize(self) -> FakeSessionManager:
        self.initialised += 1
        return self.manager

    async def dispose(self) -> None:
        self.disposed += 1

    @property
    def is_initialized(self) -> bool:
        return self.initialised > 0
