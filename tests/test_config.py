import pytest
from pydantic import ValidationError

from voice_agent.config import AppConfig

LIVEKIT_VARS = ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET")


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for name in (*LIVEKIT_VARS, "STT_MODEL", "LLM_MODEL", "TTS_MODEL", "TTS_VOICE"):
        monkeypatch.delenv(name, raising=False)


def test_missing_livekit_variable_raises_clear_error(monkeypatch):
    monkeypatch.setenv("LIVEKIT_URL", "wss://x.livekit.cloud")
    monkeypatch.setenv("LIVEKIT_API_KEY", "key")
    with pytest.raises(ValidationError) as exc:
        AppConfig(_env_file=None)
    assert "livekit_api_secret" in str(exc.value)


def test_model_defaults(monkeypatch):
    for name in LIVEKIT_VARS:
        monkeypatch.setenv(name, "x")
    cfg = AppConfig(_env_file=None)
    assert cfg.stt_model == "deepgram/nova-3"
    assert cfg.llm_model == "openai/gpt-5.4-mini"
    assert cfg.tts_model == "cartesia/sonic-3"
    assert cfg.tts_voice


def test_blank_env_values_use_defaults(monkeypatch):
    for name in LIVEKIT_VARS:
        monkeypatch.setenv(name, "x")
    monkeypatch.setenv("TTS_VOICE", "")
    assert AppConfig(_env_file=None).tts_voice


def test_voice_for_language_with_fallback(monkeypatch):
    for name in LIVEKIT_VARS:
        monkeypatch.setenv(name, "x")
    monkeypatch.setenv("TTS_VOICE", "generic")
    monkeypatch.setenv("TTS_VOICE_DE", "german-voice")
    cfg = AppConfig(_env_file=None)
    assert cfg.voice_for("de") == "german-voice"
    assert cfg.voice_for("en") == "generic"  # blank per-language value falls back
    assert cfg.voice_for("xx") == "generic"
