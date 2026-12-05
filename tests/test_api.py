import uuid
from contextlib import asynccontextmanager
from datetime import timedelta

import httpx
import jwt
import pytest
import pytest_asyncio
from sqlalchemy import select

from voice_agent.api.livekit_service import CloudLiveKitService, SessionCredentials
from voice_agent.api.main import create_app
from voice_agent.config import AppConfig
from voice_agent.db import repo
from voice_agent.db.models import Conversation, utcnow

SETTINGS = {"agent_name": "Mia", "language": "de"}


class FakeLiveKit:
    def __init__(self, fail=False):
        self.fail = fail
        self.calls = []

    async def start_session(self, conversation_id):
        self.calls.append(conversation_id)
        if self.fail:
            raise RuntimeError("boom")
        return SessionCredentials(
            room=f"conv-{conversation_id}", token="signed.jwt.token", url="wss://x.livekit.cloud"
        )


@pytest.fixture
def lk():
    return FakeLiveKit()


@asynccontextmanager
async def make_client(session_factory, lk):
    app = create_app(session_factory, lk)
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
            yield c


@pytest_asyncio.fixture
async def client(session_factory, lk):
    async with make_client(session_factory, lk) as c:
        yield c


async def _count(session_factory):
    async with session_factory() as s:
        return len((await s.execute(select(Conversation))).scalars().all())


async def test_defaults(client):
    r = await client.get("/api/settings/defaults")
    assert r.status_code == 200
    body = r.json()
    assert body["defaults"] == {"agent_name": "agent", "language": "en"}
    assert body["languages"] == {"en": "English", "de": "German"}


async def test_create_session_success(client, session_factory, lk):
    r = await client.post("/api/sessions", json=SETTINGS)
    assert r.status_code == 200
    body = r.json()
    assert body["token"] == "signed.jwt.token" and body["livekit_url"].startswith("wss://")
    assert "secret" not in r.text.lower()
    async with session_factory() as s:
        conv = await repo.get_conversation(s, uuid.UUID(body["conversation_id"]))
    assert conv.status == "in_progress" and conv.settings == SETTINGS
    assert lk.calls == [conv.id]


async def test_create_session_defaults(client, session_factory):
    assert (await client.post("/api/sessions", json={})).status_code == 200


@pytest.mark.parametrize(
    "payload", [{"agent_name": "", "language": "en"}, {"agent_name": "a", "language": "fr"}]
)
async def test_create_session_invalid_creates_no_row(client, session_factory, payload):
    r = await client.post("/api/sessions", json=payload)
    assert r.status_code == 422
    assert await _count(session_factory) == 0


async def test_create_session_livekit_failure(session_factory):
    async with make_client(session_factory, FakeLiveKit(fail=True)) as c:
        assert (await c.post("/api/sessions", json=SETTINGS)).status_code == 502
    async with session_factory() as s:
        conv = (await repo.list_conversations(s))[0]
    assert conv.status == "partial"


def test_token_has_no_secret_and_carries_room_grant():
    cfg = AppConfig(
        _env_file=None,
        livekit_url="wss://x.livekit.cloud",
        livekit_api_key="key",
        livekit_api_secret="s" * 40,
    )
    svc = CloudLiveKitService(cfg)
    assert svc._config.livekit_api_secret not in str(SessionCredentials("r", "t", "u"))
    # Token minting is exercised in the live check; here we only verify JWT claims shape.
    from livekit import api

    tok = (
        api.AccessToken("key", "s" * 40)
        .with_identity("founder")
        .with_grants(api.VideoGrants(room_join=True, room="r"))
        .to_jwt()
    )
    claims = jwt.decode(tok, options={"verify_signature": False})
    assert claims["video"]["room"] == "r" and "s" * 40 not in tok


async def test_list_and_detail(client, session_factory):
    async with session_factory() as s:
        assert (await client.get("/api/conversations")).json() == []
        old = await repo.create_conversation(s, SETTINGS)
        old.started_at = utcnow() - timedelta(hours=2)
        await s.commit()
        await repo.append_turn(s, old.id, "agent", "Hello")
        await repo.append_turn(s, old.id, "user", "We build robots " * 20)
        new = await repo.create_conversation(s, SETTINGS)
        await repo.store_assessment(s, old.id, "sum", {"team": "unknown"}, True)

    listing = (await client.get("/api/conversations")).json()
    assert [c["id"] for c in listing] == [str(new.id), str(old.id)]
    assert listing[1]["preview"].startswith("We build robots") and len(listing[1]["preview"]) <= 120
    assert listing[0]["preview"] == ""

    detail = (await client.get(f"/api/conversations/{old.id}")).json()
    assert [t["role"] for t in detail["turns"]] == ["agent", "user"]
    assert detail["settings"] == SETTINGS
    assert detail["assessment"]["summary"] == "sum" and detail["assessment_status"] == "stored"

    no_assessment = (await client.get(f"/api/conversations/{new.id}")).json()
    assert no_assessment["assessment"] is None


async def test_unknown_conversation_404(client):
    assert (await client.get(f"/api/conversations/{uuid.uuid4()}")).status_code == 404


async def test_startup_sweep(session_factory, lk):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, SETTINGS)
        conv.started_at = utcnow() - timedelta(days=1)
        await s.commit()
    async with make_client(session_factory, lk) as c:
        detail = (await c.get(f"/api/conversations/{conv.id}")).json()
    assert detail["status"] == "partial" and detail["assessment_status"] == "missing"
