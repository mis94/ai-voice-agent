import asyncio
import logging
import uuid

from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import AgentServer, AgentSession, JobContext, cli, inference
from livekit.agents.llm import ChatMessage
from livekit.agents.voice import ConversationItemAddedEvent
from livekit.agents.voice.room_io import RoomOptions

from voice_agent.agent.interviewer import Interviewer
from voice_agent.agent.recorder import TurnRecorder
from voice_agent.agent.state import SessionState
from voice_agent.assessment.generate import run_assessment
from voice_agent.assessment.llm import make_completer
from voice_agent.config import get_config
from voice_agent.core.prompt import build_greeting_instructions
from voice_agent.core.settings import AGENT_DISPATCH_NAME, AgentSettings
from voice_agent.db import repo
from voice_agent.db.session import get_session_factory

load_dotenv()
logger = logging.getLogger("voice_agent.worker")

server = AgentServer()

RPC_SUBMIT = "submit_turn"
RPC_STOP = "stop_speaking"


def build_session(settings: AgentSettings, state: SessionState) -> AgentSession:
    cfg = get_config()
    creds = {"api_key": cfg.livekit_api_key, "api_secret": cfg.livekit_api_secret}
    return AgentSession(
        stt=inference.STT(cfg.stt_model, language=settings.language, **creds),
        llm=inference.LLM(cfg.llm_model, **creds),
        tts=inference.TTS(
            cfg.tts_model,
            voice=cfg.voice_for(settings.language),
            language=settings.language,
            **creds,
        ),
        # Manual turn-taking: a turn ends only when the browser sends submit_turn, and
        # speech never interrupts the agent (only the stop signal does).
        turn_handling={"turn_detection": "manual", "interruption": {"enabled": False}},
        userdata=state,
    )


async def finalize(state: SessionState, recorder: TurnRecorder) -> None:
    """Runs on every end of a conversation (finish, stop, tab close, disconnect)."""
    try:
        await recorder.flush()
        async with state.session_factory() as s:
            # First status wins: `complete` set by finish_conversation is kept.
            await repo.finish_conversation(s, state.conversation_id, "partial")
        # Runs for complete and partial conversations, so post-summary corrections count.
        await run_assessment(
            state.session_factory, state.conversation_id, make_completer(get_config())
        )
    except Exception:
        logger.exception("finalizing conversation failed")


@server.rtc_session(agent_name=AGENT_DISPATCH_NAME)
async def entrypoint(ctx: JobContext) -> None:
    conversation_id = uuid.UUID(ctx.job.metadata)
    factory = get_session_factory()
    async with factory() as s:
        conv = await repo.get_conversation(s, conversation_id)
    if conv is None:
        logger.error("conversation %s not found", conversation_id)
        return
    settings = AgentSettings(**conv.settings)
    state = SessionState(conversation_id, settings, factory)
    session = build_session(settings, state)
    recorder = TurnRecorder(factory, conversation_id)

    @session.on("conversation_item_added")
    def _on_item(ev: ConversationItemAddedEvent) -> None:
        item = ev.item
        if isinstance(item, ChatMessage):
            recorder.add(item.role, item.text_content or "", item.interrupted, ev.created_at)

    @session.on("user_input_transcribed")
    def _on_transcript(ev) -> None:
        if ev.is_final:
            logger.info("user transcript (unsubmitted): %s", ev.transcript)

    @session.on("agent_state_changed")
    def _on_agent_state(ev) -> None:
        # Speech the user produced while the agent talked is not a turn: drop it.
        if ev.old_state == "speaking":
            session.clear_user_turn()

    finalized = asyncio.Event()

    async def _finalize_once() -> None:
        if finalized.is_set():
            return
        finalized.set()
        await finalize(state, recorder)

    # Closing the session (stop button, tab closed, connection lost, finish) does not end the
    # job by itself, so finalize on close and then shut the job down to release resources.
    @session.on("close")
    def _on_close(ev) -> None:
        async def _run() -> None:
            await _finalize_once()
            ctx.shutdown(reason="session closed")

        asyncio.create_task(_run())

    ctx.add_shutdown_callback(_finalize_once)

    await session.start(
        Interviewer(settings),
        room=ctx.room,
        room_options=RoomOptions(close_on_disconnect=True),
    )

    def _commit_done(fut: asyncio.Future) -> None:
        if not fut.cancelled() and (exc := fut.exception()):
            logger.warning("commit_user_turn failed: %s", exc)

    async def _submit(data: rtc.RpcInvocationData) -> str:
        if session.agent_state in ("speaking", "thinking"):
            return "ignored"
        session.commit_user_turn().add_done_callback(_commit_done)
        return "ok"

    async def _stop(data: rtc.RpcInvocationData) -> str:
        await session.interrupt(force=True)
        session.clear_user_turn()
        return "ok"

    ctx.room.local_participant.register_rpc_method(RPC_SUBMIT, _submit)
    ctx.room.local_participant.register_rpc_method(RPC_STOP, _stop)

    await session.generate_reply(instructions=build_greeting_instructions(settings))


if __name__ == "__main__":
    cli.run_app(server)
