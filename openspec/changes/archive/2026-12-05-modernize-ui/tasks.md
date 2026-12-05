# Tasks

## 1. i18n foundation

- [x] 1.1 Add `web/src/i18n/` with `en.ts`, `de.ts` (typed to the same key set), `I18nProvider` and `useI18n()` (`t` with `{param}` interpolation, `lang`, `setLang`, `formatDateTime`); verify `npm run build` fails if a German key is removed and passes with parity
- [x] 1.2 Resolve the initial UI language (saved choice, else `navigator.language` `de*` → German, else English), persist changes under their own localStorage key and set `<html lang>`; verify with unit tests for saved / German browser / unsupported browser / persistence
- [x] 1.3 Wire the provider in `main.tsx` and make test renders use it with English default; verify existing Vitest suite still passes

## 2. Design system and app shell

- [x] 2.1 Rewrite `styles.css` with design tokens (colour, spacing, radius, shadow, type scale) and base element and component classes (buttons, inputs, cards, badges, bubbles); verify visually in `make web`
- [x] 2.2 Add `AppShell` (sticky header with brand, Start/History navigation, language switch, centered container) and use it in `App`; verify the language switch changes header text immediately and persists across reload
- [x] 2.3 Update `index.html` title and add shell/switch render tests; verify `npm test` passes

## 3. Landing page and routes

- [x] 3.1 Add the `/` landing page (hero, how it works including the manual-submit rule and microphone note, assessed topics, call to action) using catalogue strings; verify a render test checks headline, steps, topics and the CTA link to `/start`
- [x] 3.2 Move the settings form to `/start`, update routes and the unknown-route redirect; verify route tests: `/` shows landing without requesting the microphone, CTA reaches the form
- [x] 3.3 Prefill the start form language: last-used settings, else UI language if offered by the API, else API default; verify unit tests for the three cases and the "previous settings win" case
- [x] 3.4 Restyle the start form; translate its labels, the language options (by code, falling back to the API name) and validation messages by changing `validateName` to return a result mapped through `t()`; verify tests for German empty-name message and option labels

## 4. Session as a conversation flow

- [x] 4.1 Add a pure live-item derivation (extend `phase.ts` or sibling) for waiting / user prompt / user text / thinking / speaking / completed / left; verify unit tests cover every row of the design table
- [x] 4.2 Rebuild `Transcript` as chat bubbles with speaker labels and the trailing live item (prompt, typing dots, speaking indicator); verify render tests for each live item
- [x] 4.3 Add the bottom control bar (primary Submit/Stop slot, separated End/Close) in a full-height layout where the transcript scrolls and the bar does not; keep the RPC calls and error line; verify tests for each state's enabled/disabled controls and a manual check with a long transcript that the bar never scrolls away
- [x] 4.4 Add `useStickToBottom` with a pure near-bottom function and a "Jump to latest" control; verify unit tests for the decision and a manual check that scrolling up stops auto-follow
- [x] 4.5 Add the completion card (link to `/history/:id`, close control) and the unexpected-leave variant; verify render tests assert the link target and close behavior
- [x] 4.6 Translate all session text; verify switching to German during a session keeps the connection and updates labels (manual, with test coverage of translated controls)

## 5. History views

- [x] 5.1 Restyle `ConversationList` and `ConversationDetailView` (cards, status badges, assessment fields grid, bubbles for turns) and translate their labels, status labels and assessment field labels, formatting dates for the UI locale; verify existing view tests updated and a German-UI test confirms labels translate while transcript and assessment text stay unchanged
- [x] 5.2 Translate empty, loading, not-found and error states in the history pages; verify render tests in both languages

## 6. Wrap-up

- [x] 6.1 Update `README.md` where it describes routes and the UI, and add the UI-language note; verify the documented routes match the app
- [x] 6.2 Run `make lint` and `make test` and `openspec validate --specs`; verify all pass
- [x] 6.3 Walk through the whole flow once in the browser in both languages (landing → start → session controls → completion link → history), without running live-service loops, and note any German text overflow; fix what is found
