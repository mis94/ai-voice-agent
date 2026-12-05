# voice-session Specification

## Purpose

Defines how a user starts, holds and ends a real-time spoken conversation with the interviewer agent from the browser, including turn-taking, live transcript and the agent's in-conversation behavior.

## Requirements

### Requirement: Start and end a conversation with a button
The system SHALL let the user start a voice conversation and end it with explicit controls in the browser. Starting SHALL require microphone permission and SHALL begin a new conversation.

#### Scenario: Start a conversation
- **WHEN** the user clicks the start button and grants microphone access
- **THEN** a new conversation begins and the agent greets the user by voice

#### Scenario: Microphone access denied
- **WHEN** the user clicks the start button and denies microphone access
- **THEN** no conversation is started and the UI shows a message explaining that microphone access is required

#### Scenario: End a conversation
- **WHEN** the user clicks the end button during a conversation
- **THEN** the audio session closes, the agent stops speaking, and the conversation is marked as ended

### Requirement: Spoken input and spoken output
The system SHALL transcribe the user's speech and respond with synthesized speech played in the browser, using a natural-sounding voice.

#### Scenario: User speaks and agent answers
- **WHEN** the user finishes speaking an utterance by clicking a 'submit' button to submit a turn and end their voice input
- **THEN** the agent generates a reply and plays it as audio

### Requirement: Manual turn submission
The system SHALL treat the user's turn as complete only when the user clicks the submit button, and SHALL NOT end a turn automatically on silence. While the user is speaking, the live transcript SHALL keep updating.

#### Scenario: Pause does not end the turn
- **WHEN** the user pauses for several seconds without clicking submit
- **THEN** the agent does not respond and the turn stays open

#### Scenario: Submit with nothing recognized
- **WHEN** the user clicks submit and no speech has been recognized
- **THEN** no turn is created and the agent does not respond

### Requirement: Low response latency
The system SHALL aim to begin the agent's audio response within 2 seconds of the user submitting their turn under normal conditions, and SHALL start playback as soon as the first part of the reply is ready instead of waiting for the full reply.

#### Scenario: Typical reply latency
- **WHEN** the user submits a short utterance on a working connection
- **THEN** the agent's audio begins within 2 seconds, typically within 1 second

### Requirement: Interruption by the user
The system SHALL provide a stop control that immediately halts the agent's speech while it is talking, after which the user can speak and submit the next turn. Speaking alone SHALL NOT interrupt the agent.

#### Scenario: Interrupt with the stop control
- **WHEN** the user clicks the stop control while the agent is talking
- **THEN** the agent stops speaking immediately and waits for the user's next submitted turn

#### Scenario: Speech does not interrupt
- **WHEN** the user speaks while the agent is talking without clicking the stop control
- **THEN** the agent keeps talking and that speech is not treated as a turn

### Requirement: Live transcript with speaker labels
The system SHALL display the conversation as it happens as a list of turns, each labeled with its speaker (user or agent), and SHALL update the list as speech is recognized or generated.

#### Scenario: Turns appear during the conversation
- **WHEN** the user or the agent speaks
- **THEN** a turn labeled with that speaker appears in the transcript with its text

#### Scenario: Agent turn is streamed
- **WHEN** the agent is producing a reply
- **THEN** the text of that turn grows in the transcript as the reply is generated

### Requirement: Follow-up questions guide the conversation
The agent SHALL drive the conversation by asking follow-up questions until it has covered team, product, stage of development, traction, market and competition, funding needs, and the planned funding round.

#### Scenario: Agent moves to an uncovered topic
- **GIVEN** the user has finished answering about the team
- **WHEN** other required topics are not yet covered
- **THEN** the agent asks a question about an uncovered topic

### Requirement: Clarify vague answers once
When information is missing or vague, the agent SHALL ask for clarification once for that point and SHALL then move on, even if the clarified answer is still incomplete.

#### Scenario: Vague answer gets one clarification
- **WHEN** the user answers "we have some customers" to a question about traction
- **THEN** the agent asks one clarifying question about the number or type of customers

#### Scenario: Answer remains vague after clarification
- **GIVEN** the agent has already asked a clarifying question about a point
- **WHEN** the user's answer is still vague
- **THEN** the agent records the point as unclear and moves on without asking again

### Requirement: No repetition within a conversation
The agent SHALL remember what has already been asked and answered during the current conversation and SHALL NOT ask for the same information again.

#### Scenario: Information given earlier is not re-requested
- **GIVEN** the user stated the team size earlier in the conversation
- **WHEN** the agent later asks about the team
- **THEN** the agent does not ask for the team size again

### Requirement: Connection failure handling
The system SHALL tell the user when the voice connection cannot be established or is lost, and SHALL preserve the conversation recorded so far.

#### Scenario: Connection drops mid-conversation
- **WHEN** the connection to the voice service is lost during a conversation
- **THEN** the UI shows a connection error and the turns recorded so far remain available in the history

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
