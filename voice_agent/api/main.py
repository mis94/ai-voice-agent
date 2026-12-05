import logging
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import timedelta

from fastapi import Depends, FastAPI, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from voice_agent.api import schemas
from voice_agent.api.livekit_service import CloudLiveKitService, LiveKitService
from voice_agent.config import get_config
from voice_agent.core.settings import (
    DEFAULT_AGENT_NAME,
    DEFAULT_LANGUAGE,
    MAX_AGENT_NAME_LENGTH,
    SUPPORTED_LANGUAGES,
    AgentSettings,
)
from voice_agent.db import repo
from voice_agent.db.session import get_session_factory

logger = logging.getLogger(__name__)

PREVIEW_LENGTH = 120


def _preview(conv) -> str:
    for t in conv.turns:
        if t.role == "user":
            text = t.text
            return text if len(text) <= PREVIEW_LENGTH else text[: PREVIEW_LENGTH - 1] + "…"
    return ""


def create_app(
    session_factory: async_sessionmaker[AsyncSession] | None = None,
    livekit: LiveKitService | None = None,
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        factory = session_factory or get_session_factory()
        app.state.session_factory = factory
        app.state.livekit = livekit or CloudLiveKitService(get_config())
        stale = timedelta(minutes=get_config().stale_after_minutes)
        async with factory() as s:
            await repo.mark_stale_partial(s, stale)
        yield

    app = FastAPI(title="AI Voice Agent", lifespan=lifespan)

    async def get_db(request: Request) -> AsyncIterator[AsyncSession]:
        async with request.app.state.session_factory() as s:
            yield s

    def get_livekit(request: Request) -> LiveKitService:
        return request.app.state.livekit

    @app.get("/api/settings/defaults", response_model=schemas.DefaultsResponse)
    async def settings_defaults():
        return schemas.DefaultsResponse(
            defaults=AgentSettings(agent_name=DEFAULT_AGENT_NAME, language=DEFAULT_LANGUAGE),
            languages=SUPPORTED_LANGUAGES,
            max_agent_name_length=MAX_AGENT_NAME_LENGTH,
        )

    @app.post("/api/sessions", response_model=schemas.SessionResponse)
    async def create_session(
        settings: AgentSettings,
        db: AsyncSession = Depends(get_db),
        lk: LiveKitService = Depends(get_livekit),
    ):
        # Invalid settings are rejected by FastAPI (422) before any row is created.
        conv = await repo.create_conversation(db, settings.model_dump())
        try:
            creds = await lk.start_session(conv.id)
        except Exception as exc:
            logger.exception("starting the LiveKit session failed")
            await repo.finish_conversation(db, conv.id, "partial")
            await repo.set_assessment_status(db, conv.id, "missing")
            raise HTTPException(502, "Could not start the voice session") from exc
        return schemas.SessionResponse(
            conversation_id=conv.id,
            room=creds.room,
            token=creds.token,
            livekit_url=creds.url,
        )

    @app.get("/api/conversations", response_model=list[schemas.ConversationSummary])
    async def list_conversations(db: AsyncSession = Depends(get_db)):
        return [
            schemas.ConversationSummary(
                id=c.id,
                started_at=c.started_at,
                ended_at=c.ended_at,
                status=c.status,
                assessment_status=c.assessment_status,
                preview=_preview(c),
            )
            for c in await repo.list_conversations(db)
        ]

    @app.get("/api/conversations/{conversation_id}", response_model=schemas.ConversationDetail)
    async def get_conversation(conversation_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
        conv = await repo.get_conversation(db, conversation_id)
        if conv is None:
            raise HTTPException(404, "Conversation not found")
        return schemas.ConversationDetail(
            id=conv.id,
            started_at=conv.started_at,
            ended_at=conv.ended_at,
            status=conv.status,
            assessment_status=conv.assessment_status,
            settings=conv.settings,
            turns=[schemas.TurnOut.model_validate(t, from_attributes=True) for t in conv.turns],
            assessment=(
                schemas.AssessmentOut.model_validate(conv.assessment, from_attributes=True)
                if conv.assessment
                else None
            ),
        )

    return app


def _app() -> FastAPI:
    return create_app()


app = _app()
