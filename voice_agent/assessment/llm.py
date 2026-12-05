from livekit.agents import inference
from livekit.agents.llm import ChatContext

from voice_agent.assessment.generate import Completer
from voice_agent.assessment.schema import StartupAssessment
from voice_agent.config import AppConfig


def make_completer(cfg: AppConfig) -> Completer:
    """Completer backed by the configured model, requesting native structured output."""
    model = inference.LLM(
        cfg.llm_model, api_key=cfg.livekit_api_key, api_secret=cfg.livekit_api_secret
    )

    async def complete(system: str, transcript: str) -> str:
        ctx = ChatContext()
        ctx.add_message(role="system", content=system)
        ctx.add_message(role="user", content=f"Transcript:\n{transcript}")
        response = await model.chat(chat_ctx=ctx, response_format=StartupAssessment).collect()
        return response.text

    return complete
