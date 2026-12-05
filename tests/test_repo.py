from datetime import timedelta

import pytest
from sqlalchemy.exc import IntegrityError

from voice_agent.db import repo
from voice_agent.db.models import Conversation, Turn, utcnow

SETTINGS = {"agent_name": "agent", "language": "en"}


async def test_turns_are_sequenced_and_ordered(session_factory):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, SETTINGS)
        await repo.append_turn(s, conv.id, "agent", "Hello")
        await repo.append_turn(s, conv.id, "user", "Hi", ts=utcnow())
        await repo.append_turn(s, conv.id, "agent", "Tell me", interrupted=True)
        got = await repo.get_conversation(s, conv.id)
    assert [t.seq for t in got.turns] == [1, 2, 3]
    assert [t.role for t in got.turns] == ["agent", "user", "agent"]
    assert got.turns[2].interrupted is True


async def test_unique_conversation_seq(session_factory):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, SETTINGS)
        await repo.append_turn(s, conv.id, "agent", "a")
        s.add(Turn(conversation_id=conv.id, seq=1, role="user", text="dup"))
        with pytest.raises(IntegrityError):
            await s.commit()


async def test_list_newest_first_and_empty(session_factory):
    async with session_factory() as s:
        assert await repo.list_conversations(s) == []
        old = await repo.create_conversation(s, SETTINGS)
        old.started_at = utcnow() - timedelta(hours=1)
        await s.commit()
        new = await repo.create_conversation(s, SETTINGS)
        got = await repo.list_conversations(s)
    assert [c.id for c in got] == [new.id, old.id]


async def test_finish_is_idempotent_first_status_wins(session_factory):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, SETTINGS)
        await repo.finish_conversation(s, conv.id, "complete")
        await repo.finish_conversation(s, conv.id, "partial")
        got = await repo.get_conversation(s, conv.id)
    assert got.status == "complete" and got.ended_at is not None


async def test_store_assessment_and_detail(session_factory):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, SETTINGS)
        await repo.store_assessment(s, conv.id, "sum", {"team": "unknown"}, True)
        await repo.store_assessment(s, conv.id, "sum2", {"team": "x"}, False)
        got = await repo.get_conversation(s, conv.id)
    assert got.assessment_status == "stored"
    assert got.assessment.summary == "sum2" and got.assessment.is_partial is False


async def test_stale_sweep(session_factory):
    async with session_factory() as s:
        stale = await repo.create_conversation(s, SETTINGS)
        stale.started_at = utcnow() - timedelta(hours=5)
        fresh = await repo.create_conversation(s, SETTINGS)
        done = await repo.create_conversation(s, SETTINGS)
        done.started_at = utcnow() - timedelta(hours=5)
        done.status = "complete"
        await s.commit()
        n = await repo.mark_stale_partial(s, timedelta(hours=1))
        stale, fresh, done = [await s.get(Conversation, c.id) for c in (stale, fresh, done)]
        for c in (stale, fresh, done):
            await s.refresh(c)
    assert n == 1
    assert (stale.status, stale.assessment_status) == ("partial", "missing")
    assert stale.ended_at is not None
    assert fresh.status == "in_progress" and done.status == "complete"
