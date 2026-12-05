from pydantic import BaseModel, Field, field_validator

# Single place to add languages. Entries are assumed (not verified) to be supported
# by both the STT and TTS models; keys are ISO 639-1 codes used by Nova-3 and Sonic-3.
SUPPORTED_LANGUAGES: dict[str, str] = {
    "en": "English",
    "de": "German",
}

DEFAULT_AGENT_NAME = "agent"
DEFAULT_LANGUAGE = "en"
MAX_AGENT_NAME_LENGTH = 40


class AgentSettings(BaseModel):
    """Per-conversation settings. Snapshotted onto the conversation at start."""

    agent_name: str = Field(default=DEFAULT_AGENT_NAME)
    language: str = Field(default=DEFAULT_LANGUAGE)

    @field_validator("agent_name")
    @classmethod
    def _validate_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Agent name is required")
        if len(v) > MAX_AGENT_NAME_LENGTH:
            raise ValueError(f"Agent name must be at most {MAX_AGENT_NAME_LENGTH} characters")
        return v

    @field_validator("language")
    @classmethod
    def _validate_language(cls, v: str) -> str:
        if v not in SUPPORTED_LANGUAGES:
            supported = ", ".join(f"{code} ({name})" for code, name in SUPPORTED_LANGUAGES.items())
            raise ValueError(f"Unsupported language '{v}'. Supported: {supported}")
        return v


# Name under which the agent worker registers for explicit dispatch.
AGENT_DISPATCH_NAME = "startup-interviewer"
