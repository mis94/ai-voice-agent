import uuid
from dataclasses import dataclass, field
from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from voice_agent.core.prompt import TOPICS
from voice_agent.core.settings import AgentSettings

TopicStatus = Literal["covered", "unclear"]


class TopicTracker:
    """Tracks which of the fixed topics are covered or unclear in one conversation."""

    def __init__(self) -> None:
        self._status: dict[str, TopicStatus] = {}

    def mark(self, topic: str, status: TopicStatus) -> None:
        if topic not in TOPICS:
            raise ValueError(f"Unknown topic '{topic}'")
        self._status[topic] = status

    @property
    def remaining(self) -> list[str]:
        return [t for t in TOPICS if t not in self._status]

    @property
    def done(self) -> bool:
        return not self.remaining

    def status_of(self, topic: str) -> TopicStatus | None:
        return self._status.get(topic)


@dataclass
class SessionState:
    """Per-conversation state stored as AgentSession userdata."""

    conversation_id: uuid.UUID
    settings: AgentSettings
    session_factory: async_sessionmaker[AsyncSession]
    topics: TopicTracker = field(default_factory=TopicTracker)
    finished: bool = False


def handle_mark_topic(topics: TopicTracker, topic: str, status: TopicStatus) -> str:
    """Record a topic and tell the model what is left. Returned text goes to the LLM."""
    try:
        topics.mark(topic, status)
    except ValueError:
        valid = ", ".join(TOPICS)
        return f"Unknown topic '{topic}'. Valid topics: {valid}."
    if topics.done:
        return (
            "All seven topics are now covered or unclear. Tell the founder you are wrapping up, "
            "speak a short summary of what you understood, and ask whether anything needs "
            "correcting. After they confirm or correct, call finish_conversation."
        )
    labels = ", ".join(f"{t} ({TOPICS[t]})" for t in topics.remaining)
    return f"Recorded {topic} as {status}. Topics still to cover: {labels}."


def handle_finish_guard(topics: TopicTracker) -> str | None:
    """Return an instruction when finishing is premature, otherwise None."""
    if topics.done:
        return None
    labels = ", ".join(topics.remaining)
    return f"You cannot finish yet. Topics still to cover or mark unclear: {labels}."
