import os

import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from voice_agent.db.models import Base

# Required config for modules that read it; tests never talk to LiveKit.
os.environ.setdefault("LIVEKIT_URL", "wss://test.livekit.cloud")
os.environ.setdefault("LIVEKIT_API_KEY", "test-key")
os.environ.setdefault("LIVEKIT_API_SECRET", "test-secret-value")

TEST_DB_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+asyncpg://voice:voice@localhost:54329/voice_agent_test",
)


@pytest_asyncio.fixture(scope="session")
async def engine():
    admin = create_async_engine(
        TEST_DB_URL.rsplit("/", 1)[0] + "/postgres", isolation_level="AUTOCOMMIT"
    )
    name = TEST_DB_URL.rsplit("/", 1)[1]
    async with admin.connect() as conn:
        exists = await conn.scalar(text("select 1 from pg_database where datname=:n"), {"n": name})
        if not exists:
            await conn.execute(text(f'create database "{name}"'))
    await admin.dispose()

    eng = create_async_engine(TEST_DB_URL)
    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield eng
    await eng.dispose()


@pytest_asyncio.fixture
async def session_factory(engine):
    async with engine.begin() as conn:
        await conn.execute(text("truncate assessments, turns, conversations cascade"))
    return async_sessionmaker(engine, expire_on_commit=False)


@pytest.fixture
def anyio_backend():
    return "asyncio"
