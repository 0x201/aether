from __future__ import annotations

from abc import ABC, abstractmethod
from contextlib import (
    AbstractAsyncContextManager,
)

from sqlalchemy.ext.asyncio import (
    AsyncSession,
)


class DatabaseSessionManager(ABC):
    @abstractmethod
    def async_session(self) -> AbstractAsyncContextManager[AsyncSession]:
        raise NotImplementedError

    @abstractmethod
    def async_uow(self) -> AbstractAsyncContextManager[AsyncSession]:
        raise NotImplementedError
