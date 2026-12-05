# Design

## Context

The web app (`web/src/`) is a small React 19 SPA with three routes (`/` start form, `/history`,
`/history/:id`) and 29 lines of CSS. `Session.tsx` renders status text, hint, three buttons and
the transcript in that vertical order, so the controls scroll away as the transcript grows. All
user-visible strings are hardcoded English in components and in `settings.ts`
(`validateName`). The API returns language names in English via `GET /api/settings/defaults`, and
AGENTS.md forbids a second language list in the frontend. See proposal.md for motivation and
scope; behavior is in the delta specs.

## Goals / Non-Goals

**Goals:**
- One consistent visual system that every page uses, with no new dependencies.
- A session screen where state, prompts and controls follow the conversation flow.
- Typed, compile-time-checked English/German strings for everything the web app renders.

**Non-Goals:**
- Dark mode, mobile layouts, theming at runtime.
- Backend changes, including localized API errors.
- Adding languages beyond English and German (the structure should make it cheap, but no
  generic locale-negotiation machinery).

## Decisions

**Routes.** `/` becomes the landing page; the settings form moves to `/start`; history routes are
unchanged. The unknown-route redirect still goes to `/`. Alternative: landing and form on one page
(rejected: crowds the hero and mixes "learn" with "configure"). The landing page never requests
the microphone; that stays in the start flow.

**Styling: plain CSS with custom properties.** One `styles.css` (split into a few imported files
if it grows) with tokens for colour, spacing, radius, shadow and type scale, and component classes
for the shell, buttons, cards, badges, bubbles and control bar. Light theme only, desktop-first.
Alternatives: Tailwind or a component library (rejected: build/config weight and a dependency for
about a dozen components). The existing class names used by tests are kept or updated together
with the tests.

**App shell.** An `AppShell` component renders a sticky header (brand, Start / History links,
language switch) and a centered content container; `App` wraps the routes in it. The session page
uses the full viewport height: header, then a flex column with a scrollable transcript region
and the control bar as a non-scrolling last child (`min-height: 0` on the scroll region). This
makes the bar always visible without `position: fixed` hacks and without covering content.

**Session as a chat flow.** `Transcript` renders bubbles (user right, agent left, labelled). The
session derives a single trailing "live item" from existing state, with no new backend signals:

| Condition (from `useVoiceAssistant` state and phase) | Trailing item |
| --- | --- |
| phase `waiting` / state connecting, initializing | "Waiting for the agent…" |
| `listening`, no user text yet | prompt: speak, then submit |
| `listening`, user text growing | the user bubble (prompt disappears) |
| `thinking` | agent bubble with typing dots |
| `speaking` | the agent bubble (streamed text) with a speaking indicator |
| phase `completed` / `left` | completion card (link to `/history/:id`, close control) |

The status derivation stays a pure function (extend `phase.ts` or add a sibling helper such as
`liveItem(...)`) so it is unit-testable without LiveKit, as AGENTS.md requires.

**Control bar.** A bottom bar with a primary slot that is Submit while the user's turn is open and
Stop while the agent speaks (one large target instead of two mostly-disabled buttons), plus a
separated, visually secondary End button (Close once finished). The existing RPC names
(`submit_turn`, `stop_speaking`) and rules are untouched; turn-taking stays manual. When neither
action applies (thinking, waiting) the primary slot is shown disabled with the matching label
rather than disappearing, so the bar does not jump. Alternative: three always-visible buttons
(rejected as noisier; the specs only require each control to be reachable and available when it
applies).

**Auto-follow scroll.** The transcript region scrolls to the bottom when content grows only if the
user was within a small threshold of the bottom before the update; otherwise a "Jump to latest"
button appears. Implemented in a small hook (`useStickToBottom`) around the scroll container.
jsdom does not implement layout or `scrollTo`, so the pure "is near bottom" decision is a plain
function with unit tests and the hook is guarded in tests.

**Completion card link.** The link goes to `/history/:conversation_id`, which already exists. The
assessment may still be generating for a moment after the agent leaves; the detail page already has
an "Assessment not available yet" state, which is acceptable.

**i18n: hand-rolled, typed catalogue.** `web/src/i18n/` contains `en.ts` (the source of truth,
`as const` object), `de.ts` typed as the same key set so a missing or extra key fails `tsc -b`, an
`I18nProvider` and a `useI18n()` hook returning `{ t, lang, setLang, formatDateTime }`. `t(key,
params?)` does simple `{name}` interpolation; no plural rules are needed for the current copy.
Alternative: react-i18next (rejected: dependency and runtime config for about 80 strings and two
languages). The provider reads the saved language from localStorage, else `navigator.language`
(`de*` → German, otherwise English), persists changes, and sets `document.documentElement.lang`.

**UI language vs agent language.** They are separate values. The UI language is stored under its
own localStorage key. The start form's initial language is: last-used conversation settings if
valid, else the UI language if the API lists it, else the API default. The form's agent-language
field remains a free choice and is what is sent to the API.

**Language names.** The API's `languages` map is English-named and is the only source of which
codes exist. The UI renders each option as `t('language.<code>')` when that key exists and falls
back to the API-provided name otherwise, so adding a language on the backend does not break the
UI; it just shows the English name until a translation is added.

**Validation messages.** `validateName` currently returns English strings. It changes to return a
discriminated result (`{ error: 'required' } | { error: 'too_long'; max: number } | null`) that the
page maps through `t()`, keeping the function pure and testable.

**Dates and times.** `toLocaleString` / `toLocaleTimeString` calls take the UI locale (`en` or
`de`) via `formatDateTime`.

**Not translated.** Transcripts, assessment summaries and field values, and API error messages
(`ApiError.message`) are shown as received. The assessment field labels in the detail view
(`Team`, `Product`, …) are interface text and are translated. The status labels (`Partial`,
`Complete`, `In progress`) move into the catalogue.

**Tests.** Existing Vitest tests are updated for the new markup. New tests: catalogue key parity,
language resolution (saved / browser / fallback), `t` interpolation, the live-item derivation
table above, the near-bottom decision, `validateName` result mapping, and render tests for the
landing page, language switch, control bar states and completion card. Wrap test renders in the
provider with English as default so existing assertions on English text keep working.

## Risks / Trade-offs

- [Restyling touches every web component and the markup tests rely on] → Change tests together with
  each component group, and keep accessible names stable (roles, `aria-label`s).
- [Primary button morphing between Submit and Stop could cause a mis-click when the agent finishes
  speaking at the moment of a click] → The two actions are never both valid; the RPC for the
  stale action is rejected or no-ops on the agent side and the existing error line surfaces it. Keep
  End visually and spatially separate.
- [Auto-scroll fighting the user] → Only follow when already near the bottom; show "Jump to latest"
  otherwise.
- [German strings are longer and may overflow buttons] → Use flexible widths and wrapping in the
  control bar and header; check by switching language during verification.
- [Mixed-language screens: English API errors in a German UI] → Accepted and documented as a
  non-goal; `ui-language` spec states backend text need not follow the UI language.
- [Bundle and maintenance cost of a hand-rolled i18n] → Small (one module, no runtime
  dependencies); revisit a library if more languages or plural rules arrive.

## Open Questions

- Exact brand name, tagline and illustration on the landing page; placeholder copy is fine for
  implementation and can be refined without changing specs.
