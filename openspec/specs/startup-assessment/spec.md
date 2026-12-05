# startup-assessment Specification

## Purpose

Defines how a conversation concludes: the agent's spoken summary, the structured record of what was learned about the startup, and the distinction between complete and partial conversations.

## Requirements

### Requirement: Agent wraps up when topics are covered
When every required topic has been covered or marked unclear, the agent SHALL tell the user it is wrapping up, give a spoken summary of what it understood, and invite the user to correct anything before ending.

#### Scenario: All topics covered
- **GIVEN** all required topics are covered or marked unclear
- **WHEN** the agent finishes its last follow-up
- **THEN** the agent speaks a summary of the startup and asks whether anything needs correcting

#### Scenario: User corrects the summary
- **WHEN** the user corrects a detail after the spoken summary
- **THEN** the correction is reflected in the stored structured record

### Requirement: Structured assessment is stored
At the end of every conversation the system SHALL store an assessment containing a text summary and structured fields for team, product, stage of development, traction, market and competition, funding needs, and the planned funding round. A field that was not discussed or remained unclear SHALL be explicitly marked as unknown, never guessed.

#### Scenario: Complete conversation produces a full assessment
- **WHEN** a conversation ends after all topics were covered
- **THEN** the stored assessment has a summary and a value for each field

#### Scenario: Missing information is marked unknown
- **GIVEN** the user never mentioned the funding round
- **WHEN** the assessment is stored
- **THEN** the funding round field is marked unknown

#### Scenario: Product and stage are recorded separately
- **GIVEN** the user described the product but never said what stage of development it is in
- **WHEN** the assessment is stored
- **THEN** the product field is filled in and the stage of development field is marked unknown

### Requirement: Conversation completion status
Each conversation SHALL have a status: `complete` when it ended after the agent's wrap-up, and `partial` when it ended before that, whether by the user pressing stop, closing the browser or losing the connection.

#### Scenario: User ends early
- **WHEN** the user presses the end button before the agent has wrapped up
- **THEN** the conversation is stored with status `partial`

#### Scenario: Conversation finished normally
- **WHEN** the conversation ends after the agent's spoken summary
- **THEN** the conversation is stored with status `complete`

### Requirement: Assessment for partial conversations
For a `partial` conversation the system SHALL still produce a best-effort assessment from the turns recorded so far, with undiscussed fields marked unknown, and SHALL label the assessment as partial.

#### Scenario: Early stop still yields a record
- **GIVEN** a conversation that covered only the team and product topics
- **WHEN** the user ends it early
- **THEN** an assessment is stored with team and product filled in and other fields marked unknown

#### Scenario: Empty conversation
- **WHEN** a conversation ends without any user turn
- **THEN** it is stored as `partial` with an assessment that states nothing was discussed

### Requirement: Assessment is viewable with the conversation
The system SHALL show the summary and structured assessment together with the transcript when a past conversation is opened.

#### Scenario: Open conversation with assessment
- **WHEN** the user opens a past conversation that has an assessment
- **THEN** the summary, the structured fields and the transcript are shown, with `partial` conversations visibly labeled

### Requirement: Assessment failure does not lose the conversation
If generating the assessment fails, the system SHALL keep the conversation and its turns, SHALL record that the assessment is missing, and SHALL make it possible to see that status in the history.

#### Scenario: Assessment generation fails
- **WHEN** the model call that produces the assessment fails at the end of a conversation
- **THEN** the conversation and turns remain stored and the history shows that no assessment is available
