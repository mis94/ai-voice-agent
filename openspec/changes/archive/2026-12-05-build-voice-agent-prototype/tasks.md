# Tasks

## 1. Project scaffolding

- [x] 1.1 Create the uv project pinned to a Python version supported by LiveKit Agents (3.13), with FastAPI, async SQLAlchemy, asyncpg, Alembic, pydantic-settings, livekit-agents and livekit-api, plus ruff and pytest as dev tools. Verify `uv sync` succeeds and `uv run python -c "import livekit.agents, fastapi, sqlalchemy"` exits 0.
- [x] 1.2 Add `.gitignore` (covering `.env`, `.venv`, `node_modules`, caches), `.env.example` documenting `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `DATABASE_URL` and the model variables with defaults `deepgram/nova-3` (STT), `openai/gpt-5.4-mini` (LLM), `cartesia/sonic-3` (TTS) and a TTS voice id, and a settings module that loads them. Verify `git status` shows no `.env` tracked, and a unit test shows the settings module raises a clear error when a LiveKit variable is missing and exposes the model defaults when they are unset.
- [x] 1.3 Add a Makefile with targets for `setup`, `db-up`, `db-down`, `migrate`, `api`, `agent`, `web`, `test`, `lint`. Verify `make lint` and `make test` run (test suite may be empty at this point).
- [x] 1.4 Add the Podman compose file for local Postgres on a non-default port and the `db-up`/`db-down` targets. Verify `make db-up` yields a container that accepts a connection (`pg_isready`).

## 2. Persistence

- [x] 2.1 Define SQLAlchemy models for `conversations`, `turns` and `assessments` per the design and an async session factory. Verify models import and a unit test creates and reads each entity against a test database.
- [x] 2.2 Configure Alembic for the async engine and generate the initial migration. Verify `make migrate` on an empty database creates all three tables and a second run is a no-op.
- [x] 2.3 Implement repository functions: create conversation, append turn (with sequence), finish conversation, store assessment, list conversations newest first, get conversation with turns and assessment, and mark stale `in_progress` conversations `partial`. Verify repository tests cover ordering, the unique `(conversation_id, seq)` constraint and the stale sweep.

## 3. Settings model

- [x] 3.1 Implement the shared settings model (agent name defaulting to `agent`, language defaulting to English) with validation for an empty or over-long name and a single supported-languages constant defaulting to English and German. Verify unit tests cover valid settings, defaults, and each rejection scenario in the agent-settings spec, and that adding a language to the constant makes it valid.
- [x] 3.2 Build the interviewer system prompt from the settings (name, language) plus the fixed tone, the seven required topics and the clarify-once and no-repetition rules. Verify a unit test renders the prompt for default and custom settings and contains the configured name, the language and all seven topics.

## 4. Backend API

- [x] 4.1 Implement the FastAPI app with `GET /api/settings/defaults` returning defaults and supported languages. Verify the endpoint test passes and the response matches the settings model.
- [x] 4.2 Implement `POST /api/sessions`: validate settings, create the conversation row with the settings snapshot, create the room, and return a LiveKit token and URL with agent dispatch carrying only the conversation id. Verify tests cover success, invalid settings (422, no row created) and that the API secret never appears in the response.
- [x] 4.3 Implement `GET /api/conversations` and `GET /api/conversations/{id}` including turns, settings and assessment status, with 404 for unknown ids and an empty list when there are none. Verify API tests cover ordering, detail contents, 404 and the empty state.
- [x] 4.4 Run the stale-conversation sweep on API startup. Verify a test that seeds an old `in_progress` conversation sees it marked `partial` with assessment status `missing` after startup.
- [x] 4.5 Document running the API and the endpoints in `README.md`. Verify the documented commands start the API and `GET /api/settings/defaults` responds.

## 5. Agent worker

- [x] 5.1 Implement the agent entrypoint: read the conversation id from job metadata, load the settings snapshot from the database, build the session with `inference.STT`, `inference.LLM` and `inference.TTS` from the configured model settings, turn off automatic turn detection (manual mode), commit the user's turn only on a submit signal from the browser, and greet using the configured name. Verify with a live session that the LiveKit credentials are accepted, the agent introduces itself by the configured name in the configured language, a pause without a submit signal gets no reply, and a submitted turn gets a spoken reply.
- [x] 5.2 Persist every finalized turn (speaker, text, timestamp, interrupted flag) as it happens. Verify a live session produces ordered rows in `turns`, and closing the browser tab mid-conversation leaves all earlier turns stored.
- [x] 5.3 Handle the stop signal from the browser by interrupting the agent's speech immediately, and record only the spoken portion of interrupted agent turns, flagged as interrupted. Verify by sending stop mid-reply and checking the stored turn is shorter than the full reply and flagged, and that speaking without sending stop does not interrupt the agent.
- [x] 5.4 Implement the `mark_topic` tool and per-session topic state, returning remaining topics to the model, and the wrap-up instruction when none remain. Verify text-mode agent tests cover covering topics, marking one unclear, and the wrap-up trigger once all seven topics are covered or unclear, and that one live run confirms the configured LLM actually calls the tool.
- [x] 5.5 Implement `finish_conversation` (status `complete`, close session) and the shutdown hook that sets `partial`, writes `ended_at`, handles disconnects and releases the STT and TTS connections. Verify tests or live checks show: normal finish stores `complete`, stop button stores `partial`, tab close stores `partial`, and a new session can start right after any of them.
- [x] 5.6 Verify the interviewer behaviors manually in a recorded live run: follow-ups drive the conversation, a vague answer gets exactly one clarification, and earlier answers are not asked again. Record observations and prompt adjustments in `docs/agent-tuning-notes.md`.

## 6. Assessment

- [x] 6.1 Define the Pydantic assessment schema (summary plus team, product, stage of development, traction, market and competition, funding needs, funding round) with explicit `unknown` values. Verify unit tests cover a full record, a record with unknown fields, and rejection of malformed output.
- [x] 6.2 Implement assessment generation from the stored transcript using the model's native structured output with schema validation and one retry, storing the result and its partial flag. Verify tests with a stubbed model cover success, malformed-then-valid output, and double failure that sets assessment status `missing` while keeping the transcript.
- [x] 6.3 Run generation from the shutdown hook for both `complete` and `partial` conversations, including an empty conversation. Verify a live early stop stores a partial assessment with undiscussed fields `unknown`, and an immediate stop stores an assessment stating nothing was discussed.
- [x] 6.4 Verify that a correction spoken after the agent's summary appears in the stored assessment, using a recorded or scripted live run.

## 7. Frontend

- [x] 7.1 Scaffold the React + Vite + TypeScript app with the LiveKit client libraries, an `/api` dev proxy and routes for conversation and history. Verify `make web` serves the app and `/api/settings/defaults` is reachable through the proxy.
- [x] 7.2 Build the start screen with the two settings fields (agent name and language), defaults from the API, client-side validation messages, and last-used settings prefilled from `localStorage`. Verify manually that defaults load, invalid input shows an error, and the previous values return after reload.
- [x] 7.3 Implement start/stop with the session token flow, microphone-permission handling and connection error display. Verify manually: allow starts a conversation, deny shows the explanation without starting, and stopping closes the session; stopping a conversation marks it `partial` in the history.
- [x] 7.4 Implement the live transcript with speaker labels and streamed agent text, plus an indicator of whether the agent is listening or speaking. Verify manually that turns appear during a call and agent text grows while it speaks.
- [x] 7.5 Add the submit and stop controls: submit is enabled while the user's turn is open and disabled while the agent speaks, stop is enabled only while the agent is speaking, each sends its signal to the worker, and a hint is shown while the user's turn is open. Verify manually that a pause without submit gets no reply, submit produces a reply, stop halts the agent immediately, and submit with no recognized speech does nothing.
- [x] 7.6 Build the history list (newest first, start time, status, preview, empty state) and the detail view with settings, assessment, `partial` label and timestamped turns, read-only, with a not-found state. Verify manually against seeded and live conversations, and with a conversation whose assessment is missing.
- [x] 7.7 Add a frontend smoke or component test for the transcript and history views (for example with Vitest). Verify `make test` runs it and it passes.

## 8. End-to-end verification and docs

- [x] 8.1 Run a full scenario: start with custom settings, hold a conversation covering all topics, hear the summary, correct a detail, end, then open it in history. Verify the transcript, settings, `complete` status and assessment all match what was said. While doing so, note in `docs/agent-tuning-notes.md` a rough submit-click to first-audio timing for a handful of turns and an impression of voice naturalness (informal, no pass/fail gate).
- [x] 8.2 Run an early-stop scenario and a connection-loss scenario (stop the worker mid-call). Verify the first yields a `partial` conversation with an assessment and the second is `partial` after the stale sweep.
- [x] 8.3 Write the `README.md` setup and run guide (prerequisites, `.env`, `make` targets in order, the model defaults and plan limits (5 concurrent STT and TTS connections, and for the LLM 100 requests/min and 200K tokens/min), the single-user assumption, and troubleshooting for microphone and credentials). Verify a clean checkout following only the README reaches a working conversation.
- [x] 8.4 Confirm no secrets or organization-specific references are present: grep the repository for the API key values and for the former organization's name. Verify both searches return nothing.

## Workflow follow-up

- If latency or voice quality misses the target in 8.1, plan a separate evaluation change that compares models and voices.
- Plan a follow-up change for the web-search tool and other extras once this change is working.
- Archive this change after the end-to-end scenarios pass.
