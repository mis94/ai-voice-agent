import pytest

from voice_agent.agent.state import (
    TopicTracker,
    handle_finish_guard,
    handle_mark_topic,
)
from voice_agent.core.prompt import TOPICS


def test_topics_covered_progressively():
    t = TopicTracker()
    out = handle_mark_topic(t, "team", "covered")
    assert "team" in out and "Topics still to cover" in out
    assert "team" not in t.remaining and len(t.remaining) == 6
    assert not t.done


def test_unclear_counts_as_done_for_wrap_up():
    t = TopicTracker()
    keys = list(TOPICS)
    for k in keys[:-1]:
        handle_mark_topic(t, k, "covered")
    assert handle_finish_guard(t) is not None
    out = handle_mark_topic(t, keys[-1], "unclear")
    assert t.status_of(keys[-1]) == "unclear"
    assert "wrapping up" in out and "finish_conversation" in out
    assert t.done and handle_finish_guard(t) is None


def test_wrap_up_only_after_all_seven():
    t = TopicTracker()
    for k in list(TOPICS)[:6]:
        out = handle_mark_topic(t, k, "covered")
        assert "wrapping up" not in out


def test_unknown_topic_is_reported_not_raised():
    t = TopicTracker()
    assert "Unknown topic" in handle_mark_topic(t, "weather", "covered")
    assert len(t.remaining) == 7
    with pytest.raises(ValueError):
        t.mark("weather", "covered")


def test_remarking_overrides():
    t = TopicTracker()
    t.mark("team", "unclear")
    t.mark("team", "covered")
    assert t.status_of("team") == "covered" and len(t.remaining) == 6
