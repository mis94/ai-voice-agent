from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DATABASE_URL = "postgresql+asyncpg://voice:voice@localhost:54329/voice_agent"


class DatabaseConfig(BaseSettings):
    """Database-only config, so migrations do not need LiveKit credentials."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = DEFAULT_DATABASE_URL


class AppConfig(BaseSettings):
    """Environment-driven configuration shared by the API and the agent worker."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    livekit_url: str
    livekit_api_key: str
    livekit_api_secret: str
    database_url: str = DEFAULT_DATABASE_URL

    stt_model: str = "deepgram/nova-3"
    llm_model: str = "openai/gpt-5.4-mini"
    tts_model: str = "cartesia/sonic-3"
    # Default Cartesia voice id (a stock Sonic voice); override via TTS_VOICE.
    tts_voice: str = "f786b574-daa5-4673-aa0c-cbe3e8534c02"

    # Optional per-language voices. Blank means: use tts_voice. A voice must match the language
    # it is used for, otherwise the speech has the voice's native accent.
    tts_voice_en: str = ""
    tts_voice_de: str = ""

    def voice_for(self, language: str) -> str:
        """Voice id for a language code (e.g. "de"), falling back to the generic voice."""
        return getattr(self, f"tts_voice_{language}", "") or self.tts_voice

    @field_validator("stt_model", "llm_model", "tts_model", "tts_voice", mode="before")
    @classmethod
    def _blank_means_default(cls, v, info):
        # An empty value in .env (e.g. `TTS_VOICE=`) falls back to the default.
        if isinstance(v, str) and not v.strip():
            return cls.model_fields[info.field_name].default
        return v

    # Conversations in_progress for longer than this are considered abandoned.
    stale_after_minutes: int = 60


@lru_cache
def get_config() -> AppConfig:
    return AppConfig()
