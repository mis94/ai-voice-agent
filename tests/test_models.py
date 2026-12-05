from sqlalchemy import select

from voice_agent.db.models import Assessment, Conversation, Turn


async def test_create_and_read_each_entity(session_factory):
    async with session_factory() as s:
        conv = Conversation(settings={"agent_name": "agent", "language": "en"})
        s.add(conv)
        await s.flush()
        s.add(Turn(conversation_id=conv.id, seq=1, role="user", text="hi"))
        s.add(Assessment(conversation_id=conv.id, summary="sum", fields={"team": "unknown"}))
        await s.commit()
        cid = conv.id

    async with session_factory() as s:
        conv = (await s.execute(select(Conversation).where(Conversation.id == cid))).scalar_one()
        assert conv.status == "in_progress"
        assert conv.assessment_status == "pending"
        assert conv.started_at is not None and conv.ended_at is None
        turn = (await s.execute(select(Turn))).scalar_one()
        assert (turn.seq, turn.role, turn.text, turn.interrupted) == (1, "user", "hi", False)
        a = (await s.execute(select(Assessment))).scalar_one()
        assert a.fields == {"team": "unknown"} and a.is_partial is False
