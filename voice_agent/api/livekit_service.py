import uuid
from dataclasses import dataclass
from datetime import timedelta
from typing import Protocol

from livekit import api

from voice_agent.config import AppConfig
from voice_agent.core.settings import AGENT_DISPATCH_NAME


@dataclass
class SessionCredentials:
    room: str
    token: str
    url: str


class LiveKitService(Protocol):
    async def start_session(self, conversation_id: uuid.UUID) -> SessionCredentials: ...


class CloudLiveKitService:
    """Creates the room with an agent dispatch and mints a browser token.

    The API secret stays here; only the signed, short-lived token reaches the browser.
    The dispatch metadata carries only the conversation id.
    """

    def __init__(self, config: AppConfig):
        self._config = config

    async def start_session(self, conversation_id: uuid.UUID) -> SessionCredentials:
        c = self._config
        room = f"conv-{conversation_id}"
        async with api.LiveKitAPI(c.livekit_url, c.livekit_api_key, c.livekit_api_secret) as lk:
            await lk.room.create_room(
                api.CreateRoomRequest(
                    name=room,
                    empty_timeout=60,
                    agents=[
                        api.RoomAgentDispatch(
                            agent_name=AGENT_DISPATCH_NAME, metadata=str(conversation_id)
                        )
                    ],
                )
            )
        token = (
            api.AccessToken(c.livekit_api_key, c.livekit_api_secret)
            .with_identity("founder")
            .with_ttl(timedelta(hours=1))
            .with_grants(
                api.VideoGrants(
                    room_join=True,
                    room=room,
                    can_publish=True,
                    can_subscribe=True,
                    can_publish_data=True,
                )
            )
            .to_jwt()
        )
        return SessionCredentials(room=room, token=token, url=c.livekit_url)
