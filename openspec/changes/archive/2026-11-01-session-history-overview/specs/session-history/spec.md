# Spec Delta

## Purpose

Overview of all previous sessions so that the user can access the review (statistics and shots) of every session afterwards – even long after ending it.

## ADDED Requirements

### Requirement: Sessions overview

The app SHALL show an overview of all stored sessions, newest first. Every entry shows the start time, club name, mode (Carry/Total), the range of the session and the number of stored shots.

#### Scenario: Overview lists all sessions

- **WHEN** the user opens the sessions overview and 3 sessions exist
- **THEN** all 3 sessions are shown, sorted by start time descending, each with date, club, mode, range and shot count

#### Scenario: No sessions present

- **WHEN** the user opens the sessions overview and no session has been stored yet
- **THEN** an understandable note such as "Noch keine Sessions vorhanden" appears

### Requirement: Navigation to the overview

The sessions overview SHALL be reachable both from the session setup (start page) and from the session summary.

#### Scenario: Open from the setup

- **WHEN** the user taps "Sessions" in the setup
- **THEN** the sessions overview is shown

#### Scenario: Open from the summary

- **WHEN** the user taps "Alle Sessions" in the session summary
- **THEN** the sessions overview is shown

### Requirement: Review of past sessions

A tap on an entry of the sessions overview SHALL open the session summary (statistics and shot list according to capability `session-stats`) of exactly this session.

#### Scenario: Open a past session

- **WHEN** the user taps an ended session in the overview
- **THEN** the statistics view of this session is shown with all stored shots, including editing/deleting the shots

### Requirement: Offline availability

The sessions overview and the review of past sessions MUST be calculated entirely locally from the stored data, without network access.

#### Scenario: History in airplane mode

- **WHEN** the device is in airplane mode and the user opens the sessions overview and displays a past session
- **THEN** the list and the review are shown correctly from the locally stored data
