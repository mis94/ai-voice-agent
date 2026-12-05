import asyncio
import logging
import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from voice_agent.db import repo

logger = logging.getLogger(__name__)

ROLE_MAP = {"user": "user", "assistant": "agent"}


class TurnRecorder:
    """Writes finalized turns to the database in order, as they happen."""

    def __init__(
        self, session_factory: async_sessionmaker[AsyncSession], conversation_id: uuid.UUID
    ) -> None:
        self._factory = session_factory
        self._conversation_id = conversation_id
        self._queue: asyncio.Queue[tuple[str, str, bool, datetime] | None] = asyncio.Queue()
        self._task = asyncio.create_task(self._run())

    def add(self, role: str, text: str, interrupted: bool, created_at: float) -> None:
        mapped = ROLE_MAP.get(role)
        text = text.strip()
        if mapped is None or not text:
            return
        self._queue.put_nowait((mapped, text, interrupted, datetime.fromtimestamp(created_at, UTC)))

    async def _run(self) -> None:
        while (item := await self._queue.get()) is not None:
            role, text, interrupted, ts = item
            try:
                async with self._factory() as s:
                    await repo.append_turn(
                        s, self._conversation_id, role, text, interrupted=interrupted, ts=ts
                    )
            except Exception:
                logger.exception("failed to store turn")

    async def flush(self) -> None:
        """Wait until every queued turn is written."""
        self._queue.put_nowait(None)
        await self._task
