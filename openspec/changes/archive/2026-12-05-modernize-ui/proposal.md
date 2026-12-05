# Proposal

## Why

The web UI is unstyled browser defaults and the voice session screen is awkward to use: the status,
the "your turn" hint and all control buttons sit above the transcript, so as the conversation grows
the user has to scroll back to the top to submit a turn, stop the agent or end the conversation.
There is also no landing page explaining what the application does, and the UI is English only
although the agent already supports English and German conversations.

## What Changes

- Add a modern, consistent visual design (design tokens, app shell with header and navigation,
  restyled start form, history list and conversation detail). Light theme only.
- Add a landing page at `/` that explains what the application does, how it works and what is
  assessed, with a call to action to start a conversation. The start form moves to `/start`.
- Redesign the voice session screen as a chat-style flow:
  - the "your turn" prompt, the live user transcription and the agent's thinking/speaking state
    appear as items in the conversation flow instead of in a status area at the top;
  - the Submit / Stop / End controls live in a bar fixed at the bottom of the session, so they are
    always reachable without scrolling;
  - the transcript follows new content automatically unless the user has scrolled up;
  - when the conversation finishes, a completion card in the flow links to that conversation's
    assessment in history.
- Add a UI language switch (English and German). All buttons, labels, headings and messages
  rendered by the web app follow the selected language, which is remembered locally. The start
  form's agent-language field is prefilled from the UI language.
- **Out of scope**: dark mode, mobile/responsive layouts, translating stored conversation content
  (transcripts, assessments) or error messages produced by the API, and any change to turn-taking
  rules or backend behavior.

## Capabilities

### New Capabilities
- `landing-page`: the public entry page that explains the application and leads to starting a
  conversation.
- `ui-language`: selecting, persisting and applying the language of the web UI (English, German).

### Modified Capabilities
- `voice-session`: session layout requirements (prompt and state shown in the conversation flow,
  controls always reachable, auto-follow of the transcript, completion card with link to the
  assessment).
- `agent-settings`: the start screen's language field is prefilled from the UI language when no
  previous conversation settings exist.

## Impact

- Code: `web/src/` only (new `i18n/` module, `styles.css` rewrite, new landing page and layout
  components, rewritten `Session`, `Transcript`, `ConversationPage`, restyled history views,
  updated routes and tests). No backend, database or migration changes.
- Dependencies: none added (plain CSS with custom properties; hand-rolled typed i18n).
- Docs: `README.md` where it describes the UI/routes; specs listed above.
