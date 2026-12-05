"""Scripted live check: joins as the founder with synthesized speech.

Usage: uv run python scripts/live_check.py [scenario]
Scenarios: basic (greeting, pause, submit, stop, disconnect), full (all topics + correction).
Requires the API, the agent worker, the database and a valid .env.
"""

import asyncio
import json
import sys
import time

import httpx
from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import inference
from livekit.agents.utils import http_context

from voice_agent.config import get_config

load_dotenv()
API = "http://localhost:8000"


class Founder:
    def __init__(self) -> None:
        self.room = rtc.Room()
        self.cfg = get_config()
        self.tts = inference.TTS(
            self.cfg.tts_model,
            voice=self.cfg.tts_voice,
            sample_rate=24000,
            api_key=self.cfg.livekit_api_key,
            api_secret=self.cfg.livekit_api_secret,
        )
        self.source: rtc.AudioSource | None = None
        self.agent_audio_frames = 0
        self.agent: rtc.RemoteParticipant | None = None
        self.log: list[str] = []

    def note(self, msg: str) -> None:
        line = f"[{time.strftime('%H:%M:%S')}] {msg}"
        self.log.append(line)
        print(line, flush=True)

    @property
    def state(self) -> str:
        if self.agent is None:
            return "none"
        return self.agent.attributes.get("lk.agent.state", "unknown")

    async def start(self, settings: dict) -> str:
        async with httpx.AsyncClient() as http:
            r = await http.post(f"{API}/api/sessions", json=settings)
            r.raise_for_status()
            info = r.json()

        @self.room.on("participant_connected")
        def _pc(p: rtc.RemoteParticipant) -> None:
            if p.kind == rtc.ParticipantKind.PARTICIPANT_KIND_AGENT:
                self.agent = p

        @self.room.on("track_subscribed")
        def _ts(track: rtc.Track, pub, p: rtc.RemoteParticipant) -> None:
            if track.kind == rtc.TrackKind.KIND_AUDIO:
                asyncio.create_task(self._count_audio(track))

        await self.room.connect(info["livekit_url"], info["token"])
        for p in self.room.remote_participants.values():
            if p.kind == rtc.ParticipantKind.PARTICIPANT_KIND_AGENT:
                self.agent = p
        self.source = rtc.AudioSource(24000, 1)
        track = rtc.LocalAudioTrack.create_audio_track("mic", self.source)
        await self.room.local_participant.publish_track(
            track, rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
        )
        return info["conversation_id"]

    async def _count_audio(self, track: rtc.Track) -> None:
        async for ev in rtc.AudioStream(track, sample_rate=24000, num_channels=1):
            # Count only frames with real signal, since silence frames stream constantly.
            if max(abs(s) for s in ev.frame.data[::50]) > 500:
                self.agent_audio_frames += 1

    async def wait_state(self, wanted: set[str], timeout: float) -> bool:
        end = time.time() + timeout
        while time.time() < end:
            if self.state in wanted:
                return True
            await asyncio.sleep(0.1)
        return False

    async def say(self, text: str) -> None:
        assert self.source is not None
        self.note(f"USER speaks: {text}")
        async for audio in self.tts.synthesize(text):
            await self.source.capture_frame(audio.frame)
        await self.source.wait_for_playout()

    async def rpc(self, method: str) -> str:
        assert self.agent is not None
        return await self.room.local_participant.perform_rpc(
            destination_identity=self.agent.identity, method=method, payload=""
        )

    async def wait_agent_done(self, timeout: float = 90) -> None:
        """Wait until the agent has started and then finished a reply."""
        await self.wait_state({"thinking", "speaking"}, 20)
        end = time.time() + timeout
        while time.time() < end and self.state in {"thinking", "speaking"}:
            await asyncio.sleep(0.2)
        await asyncio.sleep(0.5)

    async def submit(self) -> float | None:
        """Submit the turn; return seconds until the agent's first audio."""
        before = self.agent_audio_frames
        t0 = time.time()
        self.note(f"submit -> {await self.rpc('submit_turn')}")
        while time.time() - t0 < 20:
            if self.agent_audio_frames > before:
                return time.time() - t0
            await asyncio.sleep(0.02)
        return None

    async def close(self) -> None:
        await self.room.disconnect()


async def dump(conv_id: str) -> dict:
    async with httpx.AsyncClient() as http:
        return (await http.get(f"{API}/api/conversations/{conv_id}")).json()


def show(conv: dict) -> None:
    print(f"status={conv['status']} assessment_status={conv['assessment_status']}")
    for t in conv["turns"]:
        flag = " [interrupted]" if t["interrupted"] else ""
        print(f"  {t['seq']:>2} {t['role']:<5} {t['text'][:160]}{flag}")
    if conv["assessment"]:
        print(json.dumps(conv["assessment"], indent=2)[:1800])


async def basic() -> None:
    f = Founder()
    conv_id = await f.start({"agent_name": "Mia", "language": "en"})
    f.note(f"conversation {conv_id}")
    assert await f.wait_state({"speaking"}, 30), "agent never greeted"
    await f.wait_agent_done()
    f.note("greeting done")

    await f.say("Hi Mia. We are building warehouse robots, there are two of us.")
    f.note("pausing 6s without submit")
    before = f.agent_audio_frames
    await asyncio.sleep(6)
    f.note(f"agent replied during pause: {f.agent_audio_frames > before} state={f.state}")

    latency = await f.submit()
    f.note(f"first audio after submit: {latency}")
    await f.wait_agent_done()

    await f.say("We have a working prototype and three pilot customers in logistics.")
    await f.submit()
    await f.wait_state({"speaking"}, 20)
    await asyncio.sleep(1.5)
    f.note(f"stop -> {await f.rpc('stop_speaking')}")
    await asyncio.sleep(1.5)
    f.note(f"state after stop: {f.state}")
    await f.close()
    await asyncio.sleep(12)  # allow shutdown hook + assessment
    show(await dump(conv_id))


async def overlap() -> None:
    """Speaking over the agent without stop must not interrupt it or become a turn."""
    f = Founder()
    conv_id = await f.start({"agent_name": "Mia", "language": "en"})
    assert await f.wait_state({"speaking"}, 30)
    await f.wait_agent_done()
    await f.say("We build warehouse robots. Please describe what you would like to know next.")
    await f.submit()
    assert await f.wait_state({"speaking"}, 20)
    await f.say("Blah blah, this is me talking over you, ignore this sentence completely.")
    f.note(f"state right after talking over agent: {f.state}")
    await f.wait_agent_done()
    await f.say("Our team is two founders.")
    await f.submit()
    await f.wait_agent_done()
    await f.close()
    await asyncio.sleep(12)
    show(await dump(conv_id))


async def vague() -> None:
    f = Founder()
    conv_id = await f.start({"agent_name": "Mia", "language": "en"})
    assert await f.wait_state({"speaking"}, 30)
    await f.wait_agent_done()
    for a in [
        "We build warehouse robots. We are two founders and we have a prototype.",
        "We have some customers.",
        "Well, a few, I would rather not say more.",
        "Hmm, I am not sure, it is all quite early.",
    ]:
        await f.say(a)
        await f.submit()
        await f.wait_agent_done()
    await f.close()
    await asyncio.sleep(12)
    show(await dump(conv_id))


async def german() -> None:
    f = Founder()
    conv_id = await f.start({"agent_name": "Mia", "language": "de"})
    assert await f.wait_state({"speaking"}, 30)
    await f.wait_agent_done()
    await f.close()
    await asyncio.sleep(10)
    show(await dump(conv_id))


async def full() -> None:
    f = Founder()
    conv_id = await f.start({"agent_name": "Mia", "language": "en"})
    f.note(f"conversation {conv_id}")
    answers = [
        "Hello. We are Robo Logistics, a Berlin startup building autonomous warehouse robots.",
        "Two founders: me, a robotics engineer, and Anna, who did logistics at a large retailer.",
        "We have a working prototype and are about to start our first paid pilots.",
        "We have three pilot customers and one signed letter of intent, but no revenue yet.",
        "The market is warehouse automation. Our competitors are Locus Robotics and Geek Plus.",
        "We want to raise one million euros to hire four engineers and build ten robots.",
        "We plan a seed round, closing around the end of next year.",
        "Yes that is right, but one correction: we have four pilot customers, not three.",
        "No, nothing else. That is all, thank you.",
    ]
    assert await f.wait_state({"speaking"}, 30)
    await f.wait_agent_done()
    for a in answers:
        if f.room.connection_state != rtc.ConnectionState.CONN_CONNECTED:
            break
        await f.say(a)
        t = await f.submit()
        f.note(f"latency {t}")
        await f.wait_agent_done()
        conv = await dump(conv_id)
        if conv["status"] != "in_progress":
            break
    await asyncio.sleep(15)
    await f.close()
    await asyncio.sleep(10)
    show(await dump(conv_id))


async def main(name: str) -> None:
    async with http_context.open():
        await {"basic": basic, "full": full, "overlap": overlap, "german": german, "vague": vague}[
            name
        ]()


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "basic"))
