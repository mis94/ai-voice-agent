# Design

## Context

Greenfield repository; local-only prototype (no CI, no deployment, no auth). Voice transport and the STT/LLM/TTS pipeline come from LiveKit Cloud on the free Build plan. The LiveKit API secret must never reach the browser, so a backend is required in addition to the agent worker. The backend stack follows a familiar local reference service: Python, uv, FastAPI, async SQLAlchemy, Alembic, Postgres in Podman. See proposal.md for motivation and scope; the specs define behavior.

Local tooling confirmed on the machine: uv, Podman (machine running), Node, openspec. The system `python3` is 3.15, which LiveKit Agents' dependencies may not support yet; the project pins its own interpreter via uv.

## Goals / Non-Goals

**Goals:**
- One command per process to run everything locally (database, API, agent worker, frontend).
- Turns are persisted by the agent worker as they happen, so nothing depends on the browser staying open.
- Model providers are swappable through configuration, not code changes, so moving off LiveKit Inference later is cheap.

**Non-Goals:**
- Authentication, multi-user separation, rate limiting, observability, containerizing the app itself.
- Resuming conversations or carrying memory across conversations (history is view-only).
- Web search and other extras (follow-up change).

## Decisions

### Process layout

```
 Browser (React + Vite)                       LiveKit Cloud
   |  POST /api/sessions {settings}              room: conv-<uuid>
   v                                               ^   ^
 FastAPI ---- creates conversation row ---+        |   | audio + transcription
   |   ---- mints token + agent dispatch --+--------+   |
   |                                                    v
   |                                        Agent worker (livekit-agents)
   |   GET /api/conversations[/id]            loads settings by conversation_id
   v                                          writes turns, status, assessment
 Postgres (Podman) <------------------------------------+
```

Four local processes: Postgres, FastAPI, agent worker, Vite dev server. FastAPI and the worker share one Python package (models, DB access, settings schema) in a single uv project; the frontend is a separate directory.

### Session start: the database is the source of truth for settings
`POST /api/sessions` validates settings, inserts the `conversations` row (status `in_progress`, settings snapshot as JSON), creates the room named after the conversation id, and returns a LiveKit token that dispatches the agent with only the conversation id as job metadata. The worker loads the settings from the database.
- *Alternative:* pass the settings through job metadata. Rejected: metadata size limits, and the database snapshot is needed anyway for history.

### Agent worker owns persistence
The worker subscribes to session events for finalized conversation items and writes each turn (speaker, text, timestamp, interrupted flag) immediately. The interrupted flag is taken from the framework's item state, and the stored text is the portion actually spoken.
- *Alternative:* the browser posts transcripts to the API. Rejected: loses data when the tab closes and duplicates the source of truth.
- The live transcript in the browser comes from LiveKit's transcription streams (including partial agent text), independent of the database.

### Turn-taking is manual
Automatic turn detection is turned off (`turn_detection="manual"`). The user's microphone stays open and speech-to-text keeps streaming, so the live transcript updates while they speak. The browser tells the worker when the user clicks submit (a LiveKit RPC or data message), and the worker commits the buffered turn so the agent replies. A stop signal makes the worker interrupt the agent's speech. Speech while the agent is talking is not treated as a turn. The LiveKit docs describe `commit_user_turn()`, `interrupt()` and `clear_user_turn()` for this; exact names and behavior are confirmed against the installed version during implementation.
- *Alternative:* the default automatic turn detection (VAD plus a turn-detector model). Rejected: long, thoughtful founder answers with pauses risk being cut off, background noise can trigger turns or interruptions, it adds an endpointing delay to every reply, and a submit click is a simpler, more predictable signal that matches the ChatGPT and Gemini voice experience.
- Unsubmitted speech is never stored; only submitted turns become `turns` rows.

### Within-conversation memory
Relies on the session's built-in chat history (sent to the LLM on every turn). No custom memory layer. "Clarify once, don't repeat" is enforced by the system prompt plus tracked topic state (next decision), not by history alone.

### Topic tracking through a tool
The agent has a `mark_topic` function tool taking a topic and a status (`covered` or `unclear`). Its result tells the model which topics remain. Tracked state lives on the session object. When none remain, the tool result instructs the model to speak the summary and ask for corrections; a second tool, `finish_conversation`, is called after the user confirms.
- *Alternative:* infer completion from the transcript with a separate LLM call each turn. Rejected: extra latency and cost on the hot path.
- The topics are the seven required ones (team, product, stage of development, traction, market and competition, funding needs, funding round), fixed in code, so "complete" always means all seven are covered or marked unclear. The tone is a fixed default in the system prompt. Only the agent name (default `agent`) and the language (default English) are user settings.

### Completion and `partial`
`finish_conversation` sets status `complete` and closes the session. Any other end (stop button, tab closed, connection lost) triggers the session-close/shutdown hook, which sets `partial`. A guard in the worker records `ended_at` in both paths.
- If the worker process dies hard, rows stay `in_progress`. On API startup, rows `in_progress` for more than a threshold are marked `partial` with assessment status `missing`.

### Assessment generation
One LLM call over the full transcript produces a Pydantic-validated record (summary plus fields for team, product, stage of development, traction, market and competition, funding needs, funding round), with an explicit `unknown` for anything not discussed. It runs in the worker's shutdown hook for both complete and partial conversations, so corrections made after the spoken summary are included. On failure: retry once, then store the conversation with assessment status `missing` and keep the transcript.
- The spoken summary (conversational model) and the stored assessment (extraction call) are deliberately separate: the first optimizes for speech, the second for accuracy and shape.
- The configured model (`openai/gpt-5.4-mini`) supports native structured output, so the assessment is requested against the Pydantic schema directly. The result is still validated, with one retry on failure.

### Data model
- `conversations(id uuid, started_at, ended_at, status, settings jsonb, assessment_status)`
- `turns(id, conversation_id, seq, role, text, ts, interrupted)` with unique `(conversation_id, seq)`
- `assessments(conversation_id pk, summary, fields jsonb, is_partial, created_at)`
Postgres in Podman, async SQLAlchemy with asyncpg, Alembic migrations run with `uv run alembic upgrade head` (no migration container; simpler than the reference's setup). The database port is deliberately not the common 5432/5433 to avoid clashing with other local databases.
- *Alternative:* SQLite. Not chosen only because the requested stack uses Postgres/Alembic; SQLite would suffice functionally.

### API surface
`POST /api/sessions`, `GET /api/conversations`, `GET /api/conversations/{id}` (turns, settings, assessment), `GET /api/settings/defaults` (defaults plus supported languages). Settings validation lives in one Pydantic model reused by the API and the worker.

### Frontend
React + Vite + TypeScript with LiveKit's React components and client SDK; Vite proxies `/api` to FastAPI. Two views: the conversation screen (settings form, start/stop, live transcript with speaker labels) and the history view (list, detail with assessment). Last-used settings are stored in `localStorage`. Connection and permission errors are surfaced inline.
- *Alternative:* Next.js. Rejected: no server rendering or routing needs; FastAPI already is the backend.

### Models and configuration
STT, LLM, TTS and the TTS voice are selected by environment variables using LiveKit Inference identifiers, so providers can be swapped without code changes. The defaults are `deepgram/nova-3` (STT), `openai/gpt-5.4-mini` (LLM) and `cartesia/sonic-3` (TTS), with the Cartesia voice id also a setting. The supported-language list is a single constant, defaulting to English and German and easy to extend; its entries are assumed, not verified, to be supported by both Nova-3 and Sonic-3. The LLM is expected to handle more languages, so STT and TTS are the limiting factors. Secrets (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, database URL) live in a gitignored `.env`; `.env.example` documents them.

### Python version and tooling
uv project pinned to a Python version supported by LiveKit Agents (the reference uses 3.13). Ruff for lint/format and pytest for tests; no CI. No organization-specific configuration, package indexes or naming from the reference project is carried over.

### Testing approach
Unit tests for settings validation, assessment schema and repositories against a test database; agent logic (topic tracking, tool behavior) tested in text mode with LiveKit's testing helpers where available. Latency and voice naturalness are verified manually.

## Risks / Trade-offs

- [Latency (~1-2 s target) and voice naturalness with the fixed models are unmeasured] → Judged by ear and a rough timing during end-to-end testing, with no pass/fail gate. If the target is missed, open a separate evaluation change; models and voice are config-only to swap.
- [Plan limits: 5 concurrent STT and 5 concurrent TTS connections] → One conversation holds one of each, so the prototype is effectively single-user. Sessions must release their connections on stop; if a start is refused because limits are hit, it surfaces as the existing connection error.
- [LLM limits: 100 requests/min and 200K tokens/min] → Each turn costs one request, each `mark_topic` call another, and the assessment one more; one conversation stays well below both limits. Headroom shrinks with parallel conversations, which are out of scope.
- [The model may skip or misuse the `mark_topic` tool in a real conversation, and topic tracking depends on it] → The model supports tool calling; confirm the behavior with a live run, tune the prompt, and swap the model by configuration if needed.
- [A user may forget to click submit and wait for a reply] → The UI shows a clear submit button and a hint while the user's turn is open; unsubmitted speech is discarded if the conversation ends.
- [LLM may skip or double-ask topics despite prompting] → Topic state in the tool result gives the model explicit remaining topics; prompt is tuned manually against recorded sessions.
- [Early stop loses the agent's spoken summary] → Accepted by design: stored assessment is still produced and labeled `partial`.
- [Worker crash leaves conversations `in_progress`] → Startup sweep marks stale rows `partial`.
- [Structured output reliability] → Pydantic validation, one retry, then `missing` status without data loss.
- [LiveKit Agents APIs evolve quickly] → Pin versions in `uv.lock` and verify event and tool APIs against the installed version during implementation.

## Open Questions

- The Cartesia voice id to use by default, and whether English and German are both well supported by Nova-3 and Sonic-3 (config-only to adjust).
- Exact threshold for treating a stale `in_progress` conversation as abandoned (a sensible default is fine).
