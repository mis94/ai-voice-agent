import uuid
from datetime import datetime

from pydantic import BaseModel

from voice_agent.core.settings import AgentSettings


class DefaultsResponse(BaseModel):
    defaults: AgentSettings
    languages: dict[str, str]
    max_agent_name_length: int


class SessionResponse(BaseModel):
    conversation_id: uuid.UUID
    room: str
    token: str
    livekit_url: str


class TurnOut(BaseModel):
    seq: int
    role: str
    text: str
    ts: datetime
    interrupted: bool


class AssessmentOut(BaseModel):
    summary: str
    fields: dict
    is_partial: bool
    created_at: datetime


class ConversationSummary(BaseModel):
    id: uuid.UUID
    started_at: datetime
    ended_at: datetime | None
    status: str
    assessment_status: str
    preview: str


class ConversationDetail(BaseModel):
    id: uuid.UUID
    started_at: datetime
    ended_at: datetime | None
    status: str
    assessment_status: str
    settings: dict
    turns: list[TurnOut]
    assessment: AssessmentOut | None
