# Agent tuning notes

Observations from live runs against LiveKit Cloud (Deepgram Nova-3 STT, GPT-5.4 mini LLM,
Cartesia Sonic-3 TTS), driven by `scripts/live_check.py`. That harness joins the room as the
founder and speaks synthesized audio, so STT is exercised on clean TTS speech, not a real
microphone. Re-check with a real voice and browser before relying on these results.

Run a scenario with: `PYTHONPATH=. uv run python scripts/live_check.py <basic|full|overlap|vague|german>`
(needs `make db-up api agent` running).

## Behavior checks

| Check | Result |
| --- | --- |
| Agent introduces itself by the configured name | Yes ("Hi, I'm Mia ...") |
| German settings | Greeting spoken in German |
| Pause of 6 s without submit | No reply, turn stays open |
| Submit | Agent replies by voice |
| Stop while agent speaks | Speech halts; stored turn holds only the spoken part, flagged interrupted |
| Speaking over the agent without stop | Agent keeps talking; the overlapping speech is not stored as a turn |
| Close without finishing (tab close equivalent) | Status `partial`, assessment stored with undiscussed fields `unknown` |
| Immediate close | Status `partial`, assessment "Nothing was discussed" |
| All seven topics, summary, correction, finish | Status `complete`; correction ("four pilot customers, not three") present in the assessment |
| `mark_topic` calls | The model calls the tool reliably; wrap-up starts only after all seven topics are covered or unclear |
| Follow-ups drive the conversation | Yes; one question per turn |
| No repetition | Team size, stage etc. were not asked again in the full run |

## Prompt adjustments

1. **Vague answers were not clarified (first run).** To "We have some customers" the agent
   marked traction `covered` and moved on, violating "clarify once". Fix: the prompt now defines
   what vague means with examples, forbids calling `mark_topic` or moving on before one specific
   clarifying question, and says to mark `unclear` only if the answer stays vague. Second run:
   one clarification ("How many customers do you have right now, and are any of them paying?"),
   then traction marked `unclear` and the agent moved on without asking again.
2. The agent sometimes combines two topics in one question ("Who do you sell to, and who are your
   main competitors?"). Acceptable for now; tighten the "one question at a time" rule if it
   becomes a problem with real speakers.

## Latency (informal, no pass/fail gate)

Measured from the harness: time from the submit RPC to the first audible agent audio frame, so it
includes the RPC round trip and network audio. Full scenario, 8 turns: 1.9, 1.9, 1.9, 2.1, 2.3,
2.2, 2.5 and 2.1 s. The first scripted run measured 3.6 s. Typical replies sit around 2 s, at the
upper edge of the 2 s target; there is no endpointing delay because turns are submitted manually.
If this needs to improve, evaluate a faster LLM or TTS model in a separate change (models are
configuration only).

## Voice naturalness

Not assessed by ear in this run. Listen to a real conversation and add an impression here.

## Other findings

- Closing the agent session does not end the job by itself: the worker finalizes (status,
  turns flush, assessment) on the session `close` event and then shuts the job down.
- A stale `uvicorn` on port 8000 can silently serve old credentials; stop it before `make api`.
- STT misrecognized "Locus Robotics" as "Locust Robotics" once; the assessment inherits such
  errors from the transcript.
