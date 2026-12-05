import logging
import uuid
from collections.abc import Awaitable, Callable

from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from voice_agent.assessment.schema import StartupAssessment, empty_assessment
from voice_agent.db import repo
from voice_agent.db.models import Turn

logger = logging.getLogger(__name__)

# A completer takes (system prompt, transcript) and returns the model's raw JSON text.
Completer = Callable[[str, str], Awaitable[str]]

SYSTEM_PROMPT = """You extract a structured assessment of a startup from an interview transcript \
between an interviewer ("agent") and a founder ("user").

Rules:
- Use only what the founder said. Never guess or infer missing facts.
- If a field was not discussed, or the founder stayed vague, write exactly "unknown" for it.
- If the founder corrected something, use the corrected version.
- The summary is two to four plain sentences about the startup.
- Product and stage of development are separate fields: describing the product does not tell you \
the stage.
"""

ATTEMPTS = 2  # one try plus one retry


def format_transcript(turns: list[Turn]) -> str:
    lines = []
    for t in turns:
        suffix = " [interrupted]" if t.interrupted else ""
        lines.append(f"{t.role}: {t.text}{suffix}")
    return "\n".join(lines)


async def generate_assessment(turns: list[Turn], complete: Completer) -> StartupAssessment:
    """Ask the model for a validated assessment; retry once on invalid output."""
    transcript = format_transcript(turns)
    last_error: Exception | None = None
    for attempt in range(ATTEMPTS):
        try:
            raw = await complete(SYSTEM_PROMPT, transcript)
            return StartupAssessment.model_validate_json(raw)
        except (ValidationError, ValueError) as exc:
            last_error = exc
            logger.warning("assessment attempt %d invalid: %s", attempt + 1, exc)
        except Exception as exc:
            last_error = exc
            logger.warning("assessment attempt %d failed: %s", attempt + 1, exc)
    assert last_error is not None
    raise last_error


async def run_assessment(
    factory: async_sessionmaker[AsyncSession],
    conversation_id: uuid.UUID,
    complete: Completer,
) -> bool:
    """Generate and store the assessment. Returns False (status `missing`) on failure."""
    async with factory() as s:
        conv = await repo.get_conversation(s, conversation_id)
        if conv is None:
            return False
        turns = list(conv.turns)
        is_partial = conv.status != "complete"

    if not any(t.role == "user" for t in turns):
        result = empty_assessment()
        is_partial = True
    else:
        try:
            result = await generate_assessment(turns, complete)
        except Exception:
            logger.exception("assessment generation failed; keeping transcript")
            async with factory() as s:
                await repo.set_assessment_status(s, conversation_id, "missing")
            return False

    async with factory() as s:
        await repo.store_assessment(
            s, conversation_id, result.summary, result.fields_dict(), is_partial
        )
    return True
