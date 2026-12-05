import json

import pytest
from pydantic import ValidationError

from voice_agent.assessment.generate import generate_assessment, run_assessment
from voice_agent.assessment.schema import FIELD_NAMES, UNKNOWN, StartupAssessment
from voice_agent.db import repo
from voice_agent.db.models import Turn

FULL = {
    "summary": "A robotics startup.",
    "team": "Two founders",
    "product": "Warehouse robots",
    "stage_of_development": "MVP",
    "traction": "3 pilots",
    "market_and_competition": "Logistics; competes with Locus",
    "funding_needs": "1M EUR for hiring",
    "funding_round": "Seed",
}


def turns(*pairs):
    return [Turn(seq=i, role=r, text=t, interrupted=False) for i, (r, t) in enumerate(pairs, 1)]


def stub(*responses):
    calls = []
    queue = list(responses)

    async def complete(system, transcript):
        calls.append((system, transcript))
        item = queue.pop(0)
        if isinstance(item, Exception):
            raise item
        return item

    complete.calls = calls
    return complete


def test_schema_full_record():
    a = StartupAssessment(**FULL)
    assert set(a.fields_dict()) == set(FIELD_NAMES) and a.fields_dict()["team"] == "Two founders"


def test_schema_with_unknown_fields():
    data = {**FULL, "funding_round": UNKNOWN, "traction": UNKNOWN}
    assert StartupAssessment(**data).fields_dict()["funding_round"] == "unknown"


@pytest.mark.parametrize(
    "bad", ["not json", json.dumps({"summary": "x"}), json.dumps({**FULL, "team": " "})]
)
def test_schema_rejects_malformed(bad):
    with pytest.raises((ValidationError, ValueError)):
        StartupAssessment.model_validate_json(bad)


async def test_generate_success_includes_transcript():
    c = stub(json.dumps(FULL))
    a = await generate_assessment(turns(("agent", "Hi"), ("user", "We build robots")), c)
    assert a.product == "Warehouse robots" and "user: We build robots" in c.calls[0][1]


async def test_generate_malformed_then_valid():
    c = stub("garbage", json.dumps(FULL))
    assert (await generate_assessment(turns(("user", "x")), c)).team == "Two founders"
    assert len(c.calls) == 2


async def test_generate_double_failure_raises():
    with pytest.raises(ValueError):
        await generate_assessment(turns(("user", "x")), stub("bad", "worse"))


async def test_run_assessment_stores_and_labels_partial(session_factory):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, {})
        await repo.append_turn(s, conv.id, "user", "We build robots")
        await repo.finish_conversation(s, conv.id, "partial")
    assert await run_assessment(session_factory, conv.id, stub(json.dumps(FULL)))
    async with session_factory() as s:
        got = await repo.get_conversation(s, conv.id)
    assert got.assessment_status == "stored" and got.assessment.is_partial is True
    assert got.assessment.fields["stage_of_development"] == "MVP"


async def test_run_assessment_complete_not_partial(session_factory):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, {})
        await repo.append_turn(s, conv.id, "user", "hello")
        await repo.finish_conversation(s, conv.id, "complete")
    await run_assessment(session_factory, conv.id, stub(json.dumps(FULL)))
    async with session_factory() as s:
        assert (await repo.get_conversation(s, conv.id)).assessment.is_partial is False


async def test_run_assessment_failure_keeps_transcript(session_factory):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, {})
        await repo.append_turn(s, conv.id, "user", "hello")
    ok = await run_assessment(
        session_factory, conv.id, stub(RuntimeError("down"), RuntimeError("down"))
    )
    assert ok is False
    async with session_factory() as s:
        got = await repo.get_conversation(s, conv.id)
    assert got.assessment_status == "missing" and got.assessment is None and len(got.turns) == 1


async def test_empty_conversation_states_nothing_discussed(session_factory):
    async with session_factory() as s:
        conv = await repo.create_conversation(s, {})
        await repo.append_turn(s, conv.id, "agent", "Hello!")
    c = stub()
    assert await run_assessment(session_factory, conv.id, c)
    assert c.calls == []  # no model call needed
    async with session_factory() as s:
        got = await repo.get_conversation(s, conv.id)
    assert (
        "nothing was discussed" in got.assessment.summary.lower()
        or "before anything" in got.assessment.summary
    )
    assert got.assessment.is_partial and set(got.assessment.fields.values()) == {UNKNOWN}
