# Spec Delta

## MODIFIED Requirements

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
