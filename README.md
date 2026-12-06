# AI Voice Agent

A local prototype of a browser-based voice agent that holds an initial conversation with a
startup founder. The agent asks follow-up questions about the team, product, stage of
development, traction, market and competition, funding needs and planned funding round, speaks
a summary, and stores the transcript plus a structured assessment.

```
Browser (React) --> FastAPI (tokens, history) --> Postgres <-- Agent worker (LiveKit Agents)
        \_____________ audio + signals _____ LiveKit Cloud _____/
```

## Prerequisites

- [uv](https://docs.astral.sh/uv/) (Python 3.13 is installed and pinned automatically)
- [Podman](https://podman.io/) with a running machine (`podman machine start`) and `podman compose`
- Node.js 20+ and npm
- A free [LiveKit Cloud](https://cloud.livekit.io) project (Build plan) for the voice transport and
  LiveKit Inference models
- A microphone and a modern browser

## Setup

1. Create `.env` from the template and fill in the LiveKit credentials from your project's
   settings page:

   ```bash
   make setup          # uv sync, npm install, copies .env.example to .env if missing
   ```

   Edit `.env`: set `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`. Everything else has
   a working default. `.env` is gitignored; never commit it.

2. Start the database and create the tables:

   ```bash
   make db-up          # Postgres in Podman on port 54329
   make migrate
   ```

3. Run the three processes, each in its own terminal:

   ```bash
   make api            # FastAPI on http://localhost:8000
   make agent          # LiveKit agent worker (must show "registered worker")
   make web            # Vite dev server on http://localhost:5173
   ```

4. Open http://localhost:5173 (the landing page), click **Start a conversation**, choose an agent
   name and language on `/start`, click **Start conversation** and allow microphone access.

Other targets: `make test` (pytest + Vitest), `make lint` (ruff + oxlint), `make db-down`.

## Specs and design decisions (OpenSpec)

This project is developed spec-first with [OpenSpec](https://github.com/Fission-AI/OpenSpec). The
design decisions and the history of changes are documented there:

- `openspec/specs/`: the current behavior requirements, one spec per capability (`agent-settings`,
  `conversation-history`, `startup-assessment`, `voice-session`).
- `openspec/changes/archive/`: every completed change with its proposal, design (including the
  rationale and alternatives considered) and tasks.

Start there if you want to know why something works the way it does. The whole system flow is also captured in Sequence Diagram.png.

## How a conversation works

Turn-taking is **manual**: the microphone stays open and the live transcript updates while you
speak, but the agent only replies after you click **Submit turn**. A pause never ends your turn.
Speaking while the agent talks does not interrupt it; click **Stop agent** to cut it off.
**End conversation** closes the session. A conversation ended before the agent's wrap-up is stored
as `partial`, with a best-effort assessment. Past conversations are in **History** (read-only).

The controls sit in a bar at the bottom of the session screen and the transcript follows the
conversation unless you scroll up (use **Jump to latest** to return). When the agent finishes, the
conversation shows a link to its assessment.

### Web routes

| Route | Page |
| --- | --- |
| `/` | Landing page: what the app does, how it works, what is assessed |
| `/start` | Agent settings and the live conversation |
| `/history` | Past conversations |
| `/history/:id` | One conversation with its assessment and transcript |

### Interface language

The web UI is available in English and German; use the switch in the header. The choice is remembered
in the browser (first visit: German if the browser language is German, otherwise English). It is
independent of the agent's conversation language, which is chosen on `/start` (prefilled from the
UI language when there is no previous conversation). Transcripts, assessments and error messages
returned by the API are shown as recorded and are not translated.

## Models and limits

| Role | Default (`.env`) |
| --- | --- |
| Speech-to-text | `deepgram/nova-3` (`STT_MODEL`) |
| LLM | `openai/gpt-5.4-mini` (`LLM_MODEL`) |
| Text-to-speech | `cartesia/sonic-3` (`TTS_MODEL`, voice `TTS_VOICE`) |

These run through LiveKit Inference on the Build plan, which allows 5 concurrent STT and 5
concurrent TTS connections, and for the LLM 100 requests/min and 200K tokens/min. One conversation
uses one STT and one TTS connection, which is far below the limits for a single user.

The voice is chosen per language: set `TTS_VOICE_EN` / `TTS_VOICE_DE` to voice ids native to that
language (browse https://play.cartesia.ai/voices); blank values fall back to `TTS_VOICE`. A voice
of the wrong language speaks with its own accent.

Supported languages (English, German) are listed in `voice_agent/core/settings.py`; they are
assumed, not verified, to work with both the STT and TTS models.

**Single-user assumption.** There is no authentication, and the app is meant to run locally for
one person at a time.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/settings/defaults` | Default settings and supported languages |
| POST | `/api/sessions` | Validate settings, create the conversation, return a LiveKit token and URL |
| GET | `/api/conversations` | List conversations, newest first |
| GET | `/api/conversations/{id}` | Turns, settings and assessment of one conversation |

The LiveKit API secret stays in the backend; the browser only receives a short-lived token.

## Troubleshooting

- **"Microphone access is required"**: allow the microphone for `localhost:5173` in the browser's
  site settings, then try again. Check that the OS has granted the browser microphone access.
- **Agent never joins ("Waiting for the agent to join…")**: `make agent` must be running and print
  `registered worker`. A wrong `LIVEKIT_*` value shows up there as an authentication error.
- **"Could not start the voice session" (HTTP 502)**: the API could not reach LiveKit; check the
  credentials in `.env` and look at the API terminal. If you changed `.env`, restart `make api`
  and `make agent`. Make sure no old API process is still holding port 8000.
- **Connection refused to Postgres**: run `make db-up` and check `podman machine list`.
- **Conversation stuck `in_progress` after the worker crashed**: restart `make api`; stale
  conversations are marked `partial` (assessment `missing`) at startup.
- **STT or TTS refused to start**: the Build plan limits concurrent connections; end other
  conversations first.

## Development notes

- `scripts/live_check.py` runs scripted conversations against the real services (synthesized
  speech instead of a microphone): `PYTHONPATH=. uv run python scripts/live_check.py full`.
- Observations and prompt tuning are recorded in `docs/agent-tuning-notes.md`.
- Out of scope for this prototype: CI, deployment, authentication, resuming conversations,
  cross-conversation memory, multi-user support.
