import pytest
from pydantic import ValidationError

from voice_agent.core import settings as settings_mod
from voice_agent.core.prompt import TOPICS, build_system_prompt
from voice_agent.core.settings import MAX_AGENT_NAME_LENGTH, AgentSettings


def test_defaults():
    s = AgentSettings()
    assert (s.agent_name, s.language) == ("agent", "en")


def test_valid_custom():
    s = AgentSettings(agent_name="  Mia ", language="de")
    assert (s.agent_name, s.language) == ("Mia", "de")


@pytest.mark.parametrize("name", ["", "   "])
def test_empty_name_rejected(name):
    with pytest.raises(ValidationError, match="required"):
        AgentSettings(agent_name=name)


def test_long_name_rejected():
    with pytest.raises(ValidationError, match="at most"):
        AgentSettings(agent_name="x" * (MAX_AGENT_NAME_LENGTH + 1))


def test_unsupported_language_rejected():
    with pytest.raises(ValidationError, match="Unsupported language"):
        AgentSettings(language="fr")


def test_adding_language_makes_it_valid(monkeypatch):
    monkeypatch.setitem(settings_mod.SUPPORTED_LANGUAGES, "fr", "French")
    assert AgentSettings(language="fr").language == "fr"


def test_prompt_default_and_custom():
    assert len(TOPICS) == 7
    for s, name, lang in [
        (AgentSettings(), "agent", "English"),
        (AgentSettings(agent_name="Mia", language="de"), "Mia", "German"),
    ]:
        p = build_system_prompt(s)
        assert f"You are {name}" in p and lang in p
        for label in TOPICS.values():
            assert label in p
        assert "exactly once" in p and "Never ask for information" in p
