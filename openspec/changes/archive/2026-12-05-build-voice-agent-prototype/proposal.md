# Proposal

## Why

We need a working prototype of a browser-based voice agent that holds an initial conversation with a startup founder: the founder speaks, the agent responds by voice, asks follow-up questions until it understands the startup, and records the outcome in a structured form. No such system exists yet (the repository is empty). The prototype runs locally only; the goal is a working, demonstrable end-to-end loop, not a production service.

## What Changes

- Add a browser UI with a start/stop button, a live transcript showing who said what, and a read-only history of past conversations with timestamps.
- Add a LiveKit-based voice pipeline (speech-to-text, LLM, text-to-speech) using LiveKit Inference on the free Build plan (Deepgram Nova-3 for STT, GPT-5.4 mini for the LLM, Cartesia Sonic-3 for TTS), run as a local Python agent worker.
- Add an interviewer behavior: the agent guides the conversation across team, product, stage of development, traction, market and competition, funding needs, and the planned funding round. It asks for clarification once when an answer is missing or vague and does not repeat already-clarified points.
- Add persistence (Postgres via Podman, SQLAlchemy, Alembic) for conversations, turns and assessments.
- Add per-session configuration (agent name and language), snapshotted onto each conversation. The interviewer's tone and the seven topics are fixed.
- Add an end-of-conversation summary and structured assessment. A conversation stopped early is stored with a `partial` status and a best-effort assessment extracted from the transcript.
- Add a FastAPI backend that issues LiveKit access tokens (the API secret never reaches the browser), dispatches the agent with the session settings, and serves the conversation history.
- Out of scope: CI, deployment, authentication, resuming past conversations, cross-conversation memory, multi-user support. The web-search tool and other extras are deferred to a follow-up change.

## Capabilities

### New Capabilities
- `voice-session`: Starting and ending a real-time voice conversation from the browser, spoken input and output, low-latency turn-taking, live transcript, and the interviewer's in-conversation behavior (follow-ups, clarify once, no repetition).
- `conversation-history`: Durable storage of every conversation and its turns (speaker, text, timestamp, interruption) and a read-only way to list and view past conversations.
- `agent-settings`: User-customizable agent name and language, applied per session and recorded with the conversation.
- `startup-assessment`: The spoken end-of-conversation summary and the structured record of what was learned, including the `partial` status for conversations stopped early.

### Modified Capabilities
<!-- None: the project has no existing specs. -->

## Impact

- **New code**: Python backend and agent worker (uv project, FastAPI, async SQLAlchemy, Alembic), React + Vite frontend, Podman compose file for local Postgres.
- **External services**: LiveKit Cloud (credentials `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`) including LiveKit Inference for STT, LLM and TTS. The fixed models are bound by Build plan limits: 5 concurrent STT connections and 5 concurrent TTS connections, and for the LLM 100 requests/min and 200K tokens/min. This is ample for a single local user.
- **Local requirements**: uv, Podman (with a running machine), Node.
- **Secrets**: kept in a gitignored `.env`; an `.env.example` documents the variables.
- **Reference**: the stack is modeled on an existing local FastAPI service; none of its organization-specific configuration, naming or tooling is carried over.
