# conversation-history Specification

## Purpose

Defines durable storage of every conversation and its turns, and a read-only way to browse past conversations with timestamps and speaker attribution.

## Requirements

### Requirement: Conversations are persisted
The system SHALL persist every conversation, including its start time, end time, status and the settings it ran with, so that it remains available after the browser is closed and after the system is restarted.

#### Scenario: Conversation survives a restart
- **GIVEN** a completed conversation
- **WHEN** the backend and the database are restarted
- **THEN** the conversation is still listed and viewable

#### Scenario: Conversation record is created at start
- **WHEN** a conversation starts
- **THEN** a conversation record with its start time and settings exists immediately, before any turn is spoken

### Requirement: Every turn is recorded with speaker and timestamp
The system SHALL record each finalized turn with its speaker (user or agent), its text and the time it occurred, in the order spoken.

#### Scenario: Turns are stored in order
- **WHEN** a conversation of several turns completes
- **THEN** its stored turns are returned in the order they occurred, each with speaker, text and timestamp

#### Scenario: Turns are stored as they happen
- **WHEN** the user closes the browser tab mid-conversation
- **THEN** all turns finalized before the tab closed are already stored

### Requirement: Interrupted agent turns keep what was spoken
When the user interrupts the agent, the system SHALL store the part of the agent's turn that was actually spoken and SHALL flag the turn as interrupted.

#### Scenario: Agent is cut off
- **WHEN** the user interrupts the agent partway through a reply
- **THEN** the stored agent turn contains only the spoken portion and is flagged as interrupted

### Requirement: List past conversations
The system SHALL provide a read-only list of past conversations, newest first, showing for each its start time, duration or end time, status, and a short preview.

#### Scenario: Conversations listed newest first
- **GIVEN** several stored conversations
- **WHEN** the user opens the history view
- **THEN** conversations are shown newest first, each with its start time and status

#### Scenario: No conversations yet
- **GIVEN** no stored conversations
- **WHEN** the user opens the history view
- **THEN** an empty state is shown instead of an error

### Requirement: View a past conversation
The system SHALL let the user open a past conversation and see all its turns with speaker labels and timestamps. History SHALL be read-only: past conversations cannot be edited, resumed or continued.

#### Scenario: Open a past conversation
- **WHEN** the user selects a conversation from the list
- **THEN** all its turns are shown in order with speaker and timestamp

#### Scenario: Unknown conversation
- **WHEN** the user opens a conversation that does not exist
- **THEN** a not-found message is shown

#### Scenario: Past conversation is not resumable
- **WHEN** the user views a past conversation
- **THEN** no control to continue or resume it is offered
