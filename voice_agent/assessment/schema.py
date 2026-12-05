from pydantic import BaseModel, Field, field_validator

UNKNOWN = "unknown"

FIELD_NAMES = (
    "team",
    "product",
    "stage_of_development",
    "traction",
    "market_and_competition",
    "funding_needs",
    "funding_round",
)


class StartupAssessment(BaseModel):
    """Structured record of what was learned. Anything not discussed must be 'unknown'."""

    summary: str = Field(description="Short prose summary of the startup as discussed")
    team: str = Field(description="Founders and team; 'unknown' if not discussed")
    product: str = Field(description="What the product is; 'unknown' if not discussed")
    stage_of_development: str = Field(
        description="Development stage (idea, prototype, MVP, launched...); 'unknown' if not said"
    )
    traction: str = Field(description="Users, revenue, customers; 'unknown' if not discussed")
    market_and_competition: str = Field(description="Market and competitors; 'unknown' if not said")
    funding_needs: str = Field(description="How much and what for; 'unknown' if not discussed")
    funding_round: str = Field(
        description="Planned round (pre-seed, seed...); 'unknown' if not said"
    )

    @field_validator(*FIELD_NAMES, "summary")
    @classmethod
    def _non_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("must not be empty; use 'unknown' when not discussed")
        return v

    def fields_dict(self) -> dict[str, str]:
        return {name: getattr(self, name) for name in FIELD_NAMES}


def empty_assessment() -> StartupAssessment:
    """Assessment for a conversation in which nothing was discussed."""
    return StartupAssessment(
        summary="Nothing was discussed: the conversation ended before the founder said anything.",
        **dict.fromkeys(FIELD_NAMES, UNKNOWN),
    )
