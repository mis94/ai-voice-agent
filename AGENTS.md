# AGENTS.md

Guidance for AI coding agents working in this repository. For human-oriented setup, the API
table and troubleshooting, see `README.md`; this file does not repeat them.

## What this project is

A local, single-user prototype of a browser voice agent that interviews a startup founder. Three
processes share one Postgres database:

- **API** (`voice_agent/api/`): FastAPI. Validates settings, creates the conversation, issues
  short-lived LiveKit tokens, serves history. Holds the LiveKit API secret.
- **Agent worker** (`voice_agent/agent/`): LiveKit Agents worker. Runs STT, LLM and TTS for a
  conversation, records turns, tracks topic coverage, and triggers the final assessment.
- **Web** (`web/`): React 19 + Vite + TypeScript SPA using LiveKit client components.

## Repository map

| Path | Contents |
| --- | --- |
| `voice_agent/core/` | Pure logic shared by API and worker: settings/languages (`settings.py`), system prompt (`prompt.py`). No I/O. |
| `voice_agent/agent/` | `worker.py` (entrypoint), `interviewer.py` (agent and tools), `state.py` (topic coverage), `recorder.py` (turn persistence) |
| `voice_agent/assessment/` | Structured assessment schema, generation, LLM call |
| `voice_agent/db/` | SQLAlchemy async models, repository functions, session factory |
| `voice_agent/config.py` | Environment-driven config (pydantic-settings) |
| `migrations/versions/` | Alembic migrations |
| `web/src/` | `pages/`, `components/`, `api.ts`, `types.ts`, pure helpers (`phase.ts`, `status.ts`, `settings.ts`) with Vitest tests next to them |
| `tests/` | pytest suite (async, session-scoped loop) |
| `scripts/live_check.py` | Scripted end-to-end conversations against real services |
| `docs/agent-tuning-notes.md` | Prompt and behavior observations; read before changing the prompt |
| `openspec/` | Behavior specs (`specs/`) and change history (`changes/archive/`) |

## Commands

Use the Makefile; do not invent alternatives.

```bash
make setup      # uv sync, npm install, create .env from .env.example if missing
make db-up      # Postgres via Podman on port 54329
make migrate    # alembic upgrade head
make api        # FastAPI on :8000 (reload)
make agent      # LiveKit worker
make web        # Vite on :5173
make test       # pytest + Vitest
make lint       # ruff check, ruff format --check, oxlint
```

Python is managed with `uv` (3.13, pinned in `.python-version`); run tools as `uv run ...`.
Frontend commands run inside `web/` with npm.

## Before you finish a change

1. `make lint` and `make test` both pass. Tests need no network or LiveKit credentials; if one
   does, that is a bug in the test.
2. If you changed a DB model, add an Alembic migration (`uv run alembic revision --autogenerate -m "..."`)
   and review it; never edit an applied migration.
3. If you changed observable behavior, update the matching spec in `openspec/specs/` (see below)
   and `README.md` where it describes that behavior.
4. Ruff is the Python formatter (line length 100, rules E, F, I, UP, B). Run
   `uv run ruff format .` rather than formatting by hand.

## Conventions

- Keep decision logic in `voice_agent/core/` or `voice_agent/agent/state.py` as plain functions so
  it is unit-testable without LiveKit or a database. The worker and API stay thin.
- Everything database-related is async (SQLAlchemy asyncio + asyncpg). Do not mix in sync sessions.
- Configuration comes only from environment variables through `voice_agent/config.py`. Add new
  settings there and to `.env.example`, with a working default where possible.
- Supported languages live in one place, `voice_agent/core/settings.py`. The web UI gets them from
  `GET /api/settings/defaults`; do not hardcode a second list in the frontend.
- Frontend: function components and hooks, strict TypeScript, API calls only through
  `web/src/api.ts`, shared types in `web/src/types.ts`.

## Domain rules that are easy to break

These come from the specs and are deliberate:

- **Turn-taking is manual.** A turn ends only when the user clicks Submit; silence never ends it,
  and speaking over the agent does not interrupt it (only the Stop control does).
- **Interrupted agent turns** store only the part actually spoken and are flagged interrupted.
- **Turns are persisted as they happen**, so a closed tab loses nothing already finalized.
- **Assessment fields never get guessed**: undiscussed or unclear fields are `unknown`. A failed
  assessment must not lose the conversation (status recorded as `missing`).
- **Conversation status** is `complete` only if it ended after the agent's wrap-up; otherwise
  `partial`, which still gets a best-effort assessment.
- **Settings are fixed per conversation** and stored with it; history shows the settings the
  conversation ran with.
- The agent clarifies a vague point **once**, then marks it unclear and moves on.

## Secrets and environment

- `.env` is gitignored and holds real LiveKit credentials. Never commit it, print its values, or
  copy them into code, tests, docs or logs. Edit `.env.example` for new variables.
- The LiveKit API secret must stay in the backend; the browser only ever receives a token.
- There is no authentication by design (local single-user prototype). Do not add network exposure
  or deployment config without being asked.

## Live services and cost

`scripts/live_check.py` and the running worker call real LiveKit Inference models (rate-limited
Build plan). Do not run them in loops or as part of routine verification; prefer unit tests. Ask
the user before running a live scenario. Prompt changes should be checked against
`docs/agent-tuning-notes.md`, and new findings added there.

## Spec-driven workflow (OpenSpec)

Requirements live in `openspec/specs/<capability>/spec.md` (`agent-settings`,
`conversation-history`, `startup-assessment`, `voice-session`). Completed changes are in
`openspec/changes/archive/`.

- For non-trivial new behavior, propose a change first (OpenSpec skills: `openspec-propose`,
  then `openspec-apply-change`, then `openspec-archive-change`) instead of editing specs directly.
- Specs describe observable behavior, not implementation. Requirements use SHALL/MUST and each has
  at least one `#### Scenario:` with WHEN/THEN.
- Validate with `openspec validate --specs`.
- Never edit files under `openspec/changes/archive/`.

## Out of scope for this prototype

CI, deployment, authentication, resuming conversations, cross-conversation memory, multi-user
support. Do not add these unprompted.

## Git

Commits for this repo are made with the author's personal GitHub identity configured in the
repo-local git config. Do not change git config, and do not commit or push unless asked.
