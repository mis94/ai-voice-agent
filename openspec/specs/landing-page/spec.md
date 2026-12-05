# landing-page Specification

## Purpose

Gives first-time visitors an introduction to what the application does and how it works, and a clear way to start a conversation or browse past ones.

## Requirements

### Requirement: Landing page is the entry point
The system SHALL show a landing page at the application's root address that explains what the application is: a voice agent that interviews a startup founder and produces a structured assessment.

#### Scenario: Open the application
- **WHEN** the user opens the application's root address
- **THEN** the landing page is shown with a headline and a short description of what the application does

### Requirement: Landing page explains how it works and what is assessed
The landing page SHALL describe the steps of a conversation (start, talk, submit each turn, receive an assessment), SHALL state that the user's turn ends only when they submit it, and SHALL list the topics the assessment covers: team, product, stage of development, traction, market and competition, funding needs, and funding round.

#### Scenario: How-it-works content
- **WHEN** the landing page is shown
- **THEN** the steps of a conversation, the manual turn submission rule and the assessed topics are visible on the page

#### Scenario: Microphone requirement is stated
- **WHEN** the landing page is shown
- **THEN** it tells the user that the browser needs microphone access to hold a conversation

### Requirement: Landing page leads to starting a conversation
The landing page SHALL offer a prominent call to action that takes the user to the start screen, where the agent settings are shown. The landing page itself SHALL NOT start a conversation or request microphone access.

#### Scenario: Call to action
- **WHEN** the user clicks the call to action on the landing page
- **THEN** the start screen with the agent settings is shown and no conversation has been started yet

### Requirement: Navigation between landing page, start screen and history
The system SHALL provide persistent navigation, visible on every page, to the landing page, the start screen and the conversation history.

#### Scenario: Navigate to history from any page
- **WHEN** the user clicks the history link while on the landing page, the start screen or a conversation's detail page
- **THEN** the conversation history is shown
