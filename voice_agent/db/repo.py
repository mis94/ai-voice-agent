import uuid
from datetime import datetime, timedelta

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from voice_agent.db.models import Assessment, Conversation, Turn, utcnow


async def create_conversation(
    s: AsyncSession, settings: dict, conversation_id: uuid.UUID | None = None
) -> Conversation:
    conv = Conversation(settings=settings)
    if conversation_id is not None:
        conv.id = conversation_id
    s.add(conv)
    await s.commit()
    return conv


async def append_turn(
    s: AsyncSession,
    conversation_id: uuid.UUID,
    role: str,
    text: str,
    *,
    interrupted: bool = False,
    ts: datetime | None = None,
) -> Turn:
    """Append a turn with the next sequence number for the conversation."""
    next_seq = select(func.coalesce(func.max(Turn.seq), 0) + 1).where(
        Turn.conversation_id == conversation_id
    )
    seq = (await s.execute(next_seq)).scalar_one()
    turn = Turn(
        conversation_id=conversation_id,
        seq=seq,
        role=role,
        text=text,
        interrupted=interrupted,
        ts=ts or utcnow(),
    )
    s.add(turn)
    await s.commit()
    return turn


async def finish_conversation(s: AsyncSession, conversation_id: uuid.UUID, status: str) -> None:
    """Set the final status and ended_at, unless the conversation already ended."""
    await s.execute(
        update(Conversation)
        .where(Conversation.id == conversation_id, Conversation.ended_at.is_(None))
        .values(status=status, ended_at=utcnow())
    )
    await s.commit()


async def set_assessment_status(s: AsyncSession, conversation_id: uuid.UUID, status: str) -> None:
    await s.execute(
        update(Conversation)
        .where(Conversation.id == conversation_id)
        .values(assessment_status=status)
    )
    await s.commit()


async def store_assessment(
    s: AsyncSession,
    conversation_id: uuid.UUID,
    summary: str,
    fields: dict,
    is_partial: bool,
) -> Assessment:
    existing = await s.get(Assessment, conversation_id)
    if existing:
        existing.summary, existing.fields, existing.is_partial = summary, fields, is_partial
        assessment = existing
    else:
        assessment = Assessment(
            conversation_id=conversation_id, summary=summary, fields=fields, is_partial=is_partial
        )
        s.add(assessment)
    await s.execute(
        update(Conversation)
        .where(Conversation.id == conversation_id)
        .values(assessment_status="stored")
    )
    await s.commit()
    return assessment


async def list_conversations(s: AsyncSession) -> list[Conversation]:
    """Newest first, with turns loaded so callers can build a preview."""
    q = (
        select(Conversation)
        .options(selectinload(Conversation.turns))
        .order_by(Conversation.started_at.desc())
    )
    return list((await s.execute(q)).scalars().all())


async def get_conversation(s: AsyncSession, conversation_id: uuid.UUID) -> Conversation | None:
    q = (
        select(Conversation)
        .where(Conversation.id == conversation_id)
        .options(selectinload(Conversation.turns), selectinload(Conversation.assessment))
        .execution_options(populate_existing=True)
    )
    return (await s.execute(q)).scalar_one_or_none()


async def mark_stale_partial(s: AsyncSession, older_than: timedelta) -> int:
    """Mark abandoned in_progress conversations partial with a missing assessment."""
    cutoff = utcnow() - older_than
    result = await s.execute(
        update(Conversation)
        .where(Conversation.status == "in_progress", Conversation.started_at < cutoff)
        .values(status="partial", ended_at=utcnow(), assessment_status="missing")
    )
    await s.commit()
    return result.rowcount
