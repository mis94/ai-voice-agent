# Spec Delta

## ADDED Requirements

### Requirement: Session state and prompts appear in the conversation flow
The system SHALL show the conversation state as part of the conversation flow, after the most recent turn, instead of in a separate area above it. While the user's turn is open, the flow SHALL show a prompt telling the user to speak and then submit. While the agent is preparing a reply, the flow SHALL show that the agent is thinking.

#### Scenario: Prompt for the user's turn
- **WHEN** the agent has finished speaking and the user's turn is open
- **THEN** a prompt asking the user to speak and then submit the turn appears after the last turn in the transcript

#### Scenario: Prompt gives way to the user's speech
- **GIVEN** the prompt for the user's turn is shown
- **WHEN** the user's speech starts being recognized
- **THEN** the recognized text appears in the flow as the user's turn, growing as speech is recognized, in place of the prompt

#### Scenario: Agent is thinking
- **WHEN** the user has submitted a turn and the agent has not started speaking yet
- **THEN** the flow shows an indication that the agent is preparing its reply

### Requirement: Session controls stay reachable
The system SHALL keep the controls for submitting a turn, stopping the agent and ending the conversation visible at the bottom of the session screen at all times, so that the user never needs to scroll to reach them however long the conversation gets. Each control SHALL be available only when its action applies: submit while the user's turn is open, stop while the agent is speaking.

#### Scenario: Controls visible in a long conversation
- **GIVEN** a conversation whose transcript is longer than the visible area
- **WHEN** the user looks at the session screen
- **THEN** the submit, stop and end controls are still visible without scrolling

#### Scenario: Submit only while the turn is open
- **WHEN** the agent is speaking
- **THEN** the control for submitting a turn is not available and the control for stopping the agent is

### Requirement: Transcript follows the conversation
The system SHALL keep the newest part of the conversation in view as new text arrives, unless the user has scrolled up to read earlier turns, in which case the view SHALL NOT jump. The system SHALL offer a way to return to the latest turn.

#### Scenario: New turn scrolls into view
- **GIVEN** the user is viewing the end of the transcript
- **WHEN** the agent's reply grows or a new turn is added
- **THEN** the newest text remains in view

#### Scenario: Reading earlier turns
- **GIVEN** the user has scrolled up to earlier turns
- **WHEN** new text arrives
- **THEN** the view stays where the user left it and a control to jump to the latest turn is offered

### Requirement: Finished conversation links to its assessment
When a conversation ends after the agent's wrap-up, the system SHALL show a completion message in the conversation flow with a link to that conversation's detail page, where its assessment is shown, and a control to close the session. When the agent leaves unexpectedly, the flow SHALL say so and still link to the conversation's detail page.

#### Scenario: Conversation completes
- **WHEN** the agent finishes the conversation after its wrap-up
- **THEN** a completion message appears in the flow with a link to the conversation's detail page and a control to close the session

#### Scenario: Agent leaves unexpectedly
- **WHEN** the agent leaves the session before wrapping up
- **THEN** the flow says the agent left unexpectedly and offers the link to the conversation's detail page and a control to close the session
