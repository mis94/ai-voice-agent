# agent-settings Specification

## Purpose

Defines the user-customizable settings of the interviewer agent (agent name and language), how they are applied to a conversation, and how they are recorded with it.

## Requirements

### Requirement: Customizable agent settings
The system SHALL let the user customize two settings before starting a conversation: the agent's name and the conversation language.

#### Scenario: Settings shown before start
- **WHEN** the user opens the start screen
- **THEN** the agent name and language are shown with their current values

### Requirement: Default settings
The system SHALL provide a default agent name, "agent", and a default language, English, so a conversation can be started without changing anything.

#### Scenario: Start with defaults
- **WHEN** the user starts a conversation without changing any setting
- **THEN** the conversation runs with the agent name "agent" and English

### Requirement: Settings shape the agent's behavior
The agent SHALL apply the settings of the conversation: it SHALL introduce itself with the configured name and speak and listen in the configured language.

#### Scenario: Custom name and language
- **WHEN** the user starts a conversation with agent name "Mia" and language German
- **THEN** the agent introduces itself as Mia and speaks and listens in German

### Requirement: Settings are validated
The system SHALL reject invalid settings (an empty agent name, an unsupported language, or an agent name beyond a reasonable length limit) before the conversation starts and SHALL tell the user what to correct.

#### Scenario: Empty agent name
- **WHEN** the user submits an empty agent name
- **THEN** no conversation is started and the UI explains that a name is required

#### Scenario: Unsupported language
- **WHEN** the user selects a language the voice pipeline does not support
- **THEN** that language is not offered or is rejected with an explanation

### Requirement: Settings are fixed per conversation and recorded
Settings SHALL be fixed for the duration of a conversation and SHALL be stored with it, so a past conversation shows the settings it ran with even if the defaults change later.

#### Scenario: Past conversation shows its settings
- **GIVEN** a past conversation that ran with agent name "Mia"
- **WHEN** the defaults are later changed to a different name
- **THEN** viewing the past conversation still shows "Mia" as the agent name

### Requirement: Last-used settings are remembered locally
The system SHALL prefill the start screen with the settings used for the previous conversation on this machine. When there is no previous conversation, the language field SHALL be prefilled from the selected UI language if the voice pipeline supports it, and from the default language otherwise.

#### Scenario: Settings prefilled
- **GIVEN** the user previously started a conversation in German
- **WHEN** the user opens the start screen again
- **THEN** the language field is prefilled with German

#### Scenario: Prefilled from UI language
- **GIVEN** no conversation was started before on this machine and the UI language is German
- **WHEN** the user opens the start screen
- **THEN** the language field is prefilled with German and can still be changed

#### Scenario: Previous settings win over UI language
- **GIVEN** the user previously started a conversation in English and the UI language is now German
- **WHEN** the user opens the start screen
- **THEN** the language field is prefilled with English
