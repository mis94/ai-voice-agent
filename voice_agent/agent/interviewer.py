import logging
from typing import Annotated, Literal

from livekit.agents import Agent, RunContext, function_tool

from voice_agent.agent.state import (
    SessionState,
    handle_finish_guard,
    handle_mark_topic,
)
from voice_agent.core.prompt import build_system_prompt
from voice_agent.core.settings import AgentSettings
from voice_agent.db import repo

logger = logging.getLogger(__name__)

TopicKey = Literal[
    "team", "product", "stage", "traction", "market", "funding_needs", "funding_round"
]


class Interviewer(Agent):
    def __init__(self, settings: AgentSettings) -> None:
        super().__init__(instructions=build_system_prompt(settings))

    @function_tool
    async def mark_topic(
        self,
        context: RunContext[SessionState],
        topic: Annotated[TopicKey, "The topic key"],
        status: Annotated[
            Literal["covered", "unclear"],
            "covered when answered, unclear when still vague after one clarification",
        ],
    ) -> str:
        """Record that a topic has been covered, or remains unclear after one clarification."""
        return handle_mark_topic(context.userdata.topics, topic, status)

    @function_tool
    async def finish_conversation(self, context: RunContext[SessionState]) -> str:
        """End the conversation. Call only after the summary and the founder's confirmation."""
        state = context.userdata
        if (blocked := handle_finish_guard(state.topics)) is not None:
            return blocked
        state.finished = True
        async with state.session_factory() as s:
            await repo.finish_conversation(s, state.conversation_id, "complete")
        # Drain so the goodbye finishes playing before the session closes.
        context.session.shutdown(drain=True)
        return "Conversation finished. Say a brief goodbye."
