# model-distribution Specification

## Purpose

Provides the respective current trained model per club over HTTP, so that the app can download it at the push of a button and use it locally.

## Requirements

### Requirement: Retrieve current model per club

The server SHALL deliver the currently registered model of the club as JSON at `GET /api/model/{club_id}`. If no model exists for the club, it MUST answer with HTTP 404.

#### Scenario: Model present

- **WHEN** a model has been trained and registered for the club and `GET /api/model/{club_id}` is called
- **THEN** the server answers with HTTP 200 and the complete model JSON

#### Scenario: No model present

- **WHEN** no model exists for the club and the endpoint is called
- **THEN** the server answers with HTTP 404

### Requirement: Model overview

The server SHALL deliver a list of all registered models with `club_id`, `club_name`, `generated_at` and `sample_count` at `GET /api/models`.

#### Scenario: Overview after two trainings

- **WHEN** models were trained for two clubs and `GET /api/models` is called
- **THEN** the response contains both entries with the named fields

### Requirement: Freshness without server restart

After a new training the endpoint SHALL deliver the new model without a server restart.

#### Scenario: New model becomes visible immediately

- **WHEN** training again and afterwards calling `GET /api/model/{club_id}` without restarting the server
- **THEN** the endpoint delivers the new model with the newer `generated_at`
